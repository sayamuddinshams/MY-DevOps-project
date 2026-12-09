# Student–Teacher 3-Tier Application (Docker Compose + AWS EKS)

**Author:** Faheem Karim  
**Repository:** https://github.com/sayamuddinshams/MY-DevOps-project

A 3-tier web application with a **React** frontend (served via Nginx), **Node.js / Express** backend API, and **MySQL 8.0** database—configured for local development with **Docker Compose** and cloud deployment on **AWS EKS** via **Terraform** and **Kubernetes manifests**.

## Architecture

- **Frontend (`student-teacher-app/`)**: React SPA served by Nginx on port `3000`. Uses runtime-injected `REACT_APP_API_BASE_URL` (default `/backend`).
- **Backend (`backend/`)**: Express REST API on port `3500` (`/backend`, `/backend/health`, `/backend/student`, `/backend/teacher`, `/backend/addstudent`, `/backend/addteacher`).
- **Database (`MySQL 8.0`)**: Persistent storage using a named Docker volume locally and an AWS EBS `gp3` volume on EKS.
- **Infrastructure (`terraform/`)**: Provisions VPC (public/private subnets, IGW, NAT Gateway), EKS cluster + managed node group, OIDC + EBS CSI Driver addon, AWS Load Balancer Controller (Helm + IAM), and Amazon ECR repositories.

---

## 1. Run Locally with Docker Compose

### Prerequisites
- Docker & Docker Compose v2

### Steps
From the `EKS-MERN-Project/` directory:

```bash
# Optional: customize ports or MySQL credentials
cp .env.example .env

# Build and start database, backend, and frontend
docker compose up --build -d
```

Verify everything is running:
- Frontend UI: `http://localhost:3000`
- Backend healthcheck (direct): `http://localhost:3500/backend/health`
- Backend via frontend Nginx proxy: `http://localhost:3000/backend/health`

Stop containers (add `-v` to also wipe the MySQL volume):
```bash
docker compose down
```

---

## 2. Deploy to AWS EKS with Terraform

### Prerequisites
- [AWS CLI](https://aws.amazon.com/cli/) configured (`aws configure`)
- [Terraform](https://developer.hashicorp.com/terraform/downloads) >= 1.5
- [kubectl](https://kubernetes.io/docs/tasks/tools/)
- [Docker](https://www.docker.com/)

### Step A: Provision AWS Infrastructure (VPC, EKS, ECR, ALB Controller, EBS CSI)
```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars   # edit region/node sizing if desired
terraform init
terraform apply
```

### Step B: Build/Push Images to ECR & Deploy Kubernetes Manifests

**Option 1 — Automated script (from `EKS-MERN-Project/`):**
- PowerShell (Windows):
  ```powershell
  .\DevOps\deploy-eks.ps1
  ```
- Bash (Linux/macOS/WSL):
  ```bash
  ./DevOps/deploy-eks.sh
  ```

**Option 2 — Manual commands:**
```bash
# 1. Read values from Terraform outputs
REGION=$(terraform -chdir=terraform output -raw aws_region)
ACCOUNT_ID=$(terraform -chdir=terraform output -raw aws_account_id)
CLUSTER_NAME=$(terraform -chdir=terraform output -raw cluster_name)
BACKEND_ECR=$(terraform -chdir=terraform output -raw ecr_backend_url)
FRONTEND_ECR=$(terraform -chdir=terraform output -raw ecr_frontend_url)

# 2. Authenticate Docker to ECR & push images
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"
docker build -f DevOps/docker/Dockerfile-Backend -t "${BACKEND_ECR}:latest" ./backend
docker push "${BACKEND_ECR}:latest"
docker build -f DevOps/docker/Dockerfile-Frontend -t "${FRONTEND_ECR}:latest" ./student-teacher-app
docker push "${FRONTEND_ECR}:latest"

# 3. Configure kubectl
aws eks update-kubeconfig --region "$REGION" --name "$CLUSTER_NAME"

# 4. Deploy manifests
kubectl apply -f DevOps/Kubernetes-Manifests/Database/namespace.yaml
kubectl apply -f DevOps/Kubernetes-Manifests/Database/storageclass.yaml
kubectl apply -f DevOps/Kubernetes-Manifests/Database/
kubectl apply -f DevOps/Kubernetes-Manifests/Backend/
kubectl apply -f DevOps/Kubernetes-Manifests/Frontend/
kubectl apply -f DevOps/Kubernetes-Manifests/ingress.yaml

# 5. Point Deployments to your ECR images
kubectl set image deployment/backend backend="${BACKEND_ECR}:latest" -n mern
kubectl set image deployment/frontend frontend="${FRONTEND_ECR}:latest" -n mern
```

### Step C: Access the Application on EKS
Wait 1–2 minutes for the AWS Application Load Balancer to provision, then get its DNS name:
```bash
kubectl get ingress mern-alb-dev -n mern
```
Open `http://<ALB-ADDRESS>` in your browser.

> **Security Note:** [DevOps/Kubernetes-Manifests/Database/secrets.yaml](DevOps/Kubernetes-Manifests/Database/secrets.yaml) contains default development credentials (`root` / `mysql123`). Update the base64 values before deploying a shared or production environment.

---

## 3. Tear Down AWS Resources (Avoid Ongoing Charges)

Delete Kubernetes resources first so the ALB and EBS volume are cleanly removed before destroying the VPC/EKS cluster:
```bash
kubectl delete -f DevOps/Kubernetes-Manifests/ingress.yaml
kubectl delete namespace mern
cd terraform
terraform destroy
```
