#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TERRAFORM_DIR="${PROJECT_ROOT}/terraform"
MANIFESTS_DIR="${PROJECT_ROOT}/DevOps/Kubernetes-Manifests"

echo "Reading Terraform outputs from ${TERRAFORM_DIR}..."
REGION="$(terraform -chdir="${TERRAFORM_DIR}" output -raw aws_region)"
ACCOUNT_ID="$(terraform -chdir="${TERRAFORM_DIR}" output -raw aws_account_id)"
CLUSTER_NAME="$(terraform -chdir="${TERRAFORM_DIR}" output -raw cluster_name)"
BACKEND_ECR="$(terraform -chdir="${TERRAFORM_DIR}" output -raw ecr_backend_url)"
FRONTEND_ECR="$(terraform -chdir="${TERRAFORM_DIR}" output -raw ecr_frontend_url)"

echo "Logging into Amazon ECR (${REGION})..."
aws ecr get-login-password --region "${REGION}" | \
  docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

echo "Building and pushing backend image..."
docker build -f "${PROJECT_ROOT}/DevOps/docker/Dockerfile-Backend" -t "${BACKEND_ECR}:latest" "${PROJECT_ROOT}/backend"
docker push "${BACKEND_ECR}:latest"

echo "Building and pushing frontend image..."
docker build -f "${PROJECT_ROOT}/DevOps/docker/Dockerfile-Frontend" -t "${FRONTEND_ECR}:latest" "${PROJECT_ROOT}/student-teacher-app"
docker push "${FRONTEND_ECR}:latest"

echo "Updating kubeconfig for EKS cluster ${CLUSTER_NAME}..."
aws eks update-kubeconfig --region "${REGION}" --name "${CLUSTER_NAME}"

echo "Applying Kubernetes manifests..."
kubectl apply -f "${MANIFESTS_DIR}/Database/namespace.yaml"
kubectl apply -f "${MANIFESTS_DIR}/Database/storageclass.yaml"
kubectl apply -f "${MANIFESTS_DIR}/Database/"
kubectl apply -f "${MANIFESTS_DIR}/Backend/"
kubectl apply -f "${MANIFESTS_DIR}/Frontend/"
kubectl apply -f "${MANIFESTS_DIR}/ingress.yaml"

echo "Updating deployment images to ECR tags..."
kubectl set image deployment/backend "backend=${BACKEND_ECR}:latest" -n mern
kubectl set image deployment/frontend "frontend=${FRONTEND_ECR}:latest" -n mern

echo "Waiting for deployments to become ready..."
kubectl rollout status deployment/database -n mern --timeout=300s
kubectl rollout status deployment/backend -n mern --timeout=300s
kubectl rollout status deployment/frontend -n mern --timeout=300s

echo "Fetching ALB Ingress address..."
kubectl get ingress mern-alb-dev -n mern
