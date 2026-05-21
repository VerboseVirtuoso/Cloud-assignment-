# Application Load Balancer Setup Guide
## DocuVault — Enterprise Document & Policy Hub

---

## Step 1: Create Target Group

1. **Navigate**: EC2 Console → **Target Groups** → **Create target group**
2. Configure:

| Parameter          | Value                |
|--------------------|----------------------|
| Target type        | Instances            |
| Name               | `docu-vault-tg`      |
| Protocol           | HTTP                 |
| Port               | 3000                 |
| VPC                | `docu-vault-vpc`     |
| Health check path  | `/api/health`        |
| Healthy threshold  | 3                    |
| Unhealthy threshold| 2                    |
| Timeout            | 5 seconds            |
| Interval           | 30 seconds           |

3. Click **Next**
4. **Register targets**: Select your EC2 instance(s) → Click **"Include as pending below"**
5. Click **Create target group**

---

## Step 2: Create Application Load Balancer

1. **Navigate**: EC2 Console → **Load Balancers** → **Create Load Balancer**
2. Select: **Application Load Balancer** → Click **Create**
3. Configure:

| Parameter          | Value                         |
|--------------------|-------------------------------|
| Name               | `docu-vault-alb`              |
| Scheme             | Internet-facing               |
| IP address type    | IPv4                          |
| VPC                | `docu-vault-vpc`              |
| Availability Zones | Select both public subnets    |
| Security group     | `alb-sg`                      |

4. **Listeners**:
   - Protocol: HTTP, Port: 80
   - Default action: Forward to `docu-vault-tg`

5. Click **Create load balancer**

---

## Step 3: Update Security Groups

Ensure EC2 security group (`ec2-app-sg`) allows inbound traffic on port **3000** ONLY from `alb-sg` security group ID.

**Do NOT** open port 3000 to `0.0.0.0/0`.

---

## Step 4: Verify

1. Wait for ALB state to become **"Active"**
2. Copy the **DNS name** from ALB details (e.g., `docu-vault-alb-123456.ap-south-1.elb.amazonaws.com`)
3. Test: `http://<ALB-DNS>/api/health`
4. Expected response:
```json
{
    "status": "healthy",
    "service": "DocuVault Document Management API",
    "timestamp": "2026-05-21T15:00:00.000Z"
}
```

---

## Architecture Flow

```
Client Browser
    ↓ (HTTP:80)
Application Load Balancer (Public Subnets)
    ↓ (HTTP:3000 — target group routing)
EC2 Instance(s) (Private Subnet — Node.js API)
    ↓                    ↓
Amazon RDS MySQL     Amazon S3
(Private Subnet)     (via VPC Endpoint)
```
