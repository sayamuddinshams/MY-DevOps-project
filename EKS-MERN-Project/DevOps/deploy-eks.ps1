$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$TerraformDir = Join-Path $ProjectRoot "terraform"
$ManifestsDir = Join-Path $ProjectRoot "DevOps\Kubernetes-Manifests"

Write-Host "Reading Terraform outputs from $TerraformDir..."
Push-Location $TerraformDir
try {
    $Region = terraform output -raw aws_region
    $AccountId = terraform output -raw aws_account_id
    $ClusterName = terraform output -raw cluster_name
    $BackendEcr = terraform output -raw ecr_backend_url
    $FrontendEcr = terraform output -raw ecr_frontend_url
} finally {
    Pop-Location
}

Write-Host "Logging into Amazon ECR ($Region)..."
$EcrRegistry = "$AccountId.dkr.ecr.$Region.amazonaws.com"
aws ecr get-login-password --region $Region | docker login --username AWS --password-stdin $EcrRegistry

Write-Host "Building and pushing backend image..."
docker build -f "$ProjectRoot\DevOps\docker\Dockerfile-Backend" -t "${BackendEcr}:latest" "$ProjectRoot\backend"
docker push "${BackendEcr}:latest"

Write-Host "Building and pushing frontend image..."
docker build -f "$ProjectRoot\DevOps\docker\Dockerfile-Frontend" -t "${FrontendEcr}:latest" "$ProjectRoot\student-teacher-app"
docker push "${FrontendEcr}:latest"

Write-Host "Updating kubeconfig for EKS cluster $ClusterName..."
aws eks update-kubeconfig --region $Region --name $ClusterName

Write-Host "Applying Kubernetes manifests..."
kubectl apply -f "$ManifestsDir\Database\namespace.yaml"
kubectl apply -f "$ManifestsDir\Database\storageclass.yaml"
kubectl apply -f "$ManifestsDir\Database\"
kubectl apply -f "$ManifestsDir\Backend\"
kubectl apply -f "$ManifestsDir\Frontend\"
kubectl apply -f "$ManifestsDir\ingress.yaml"

Write-Host "Updating deployment images to ECR tags..."
kubectl set image deployment/backend backend="${BackendEcr}:latest" -n mern
kubectl set image deployment/frontend frontend="${FrontendEcr}:latest" -n mern

Write-Host "Waiting for deployments to become ready..."
kubectl rollout status deployment/database -n mern --timeout=300s
kubectl rollout status deployment/backend -n mern --timeout=300s
kubectl rollout status deployment/frontend -n mern --timeout=300s

Write-Host "Fetching ALB Ingress address..."
kubectl get ingress mern-alb-dev -n mern
