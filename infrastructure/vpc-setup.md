# VPC & Networking Setup Guide
## DocuVault — AWS Enterprise Policy & Document Hub Infrastructure

---

## 1. VPC Configuration

### Create VPC using "VPC and More" Wizard
1. **Navigate**: AWS Console → VPC → Click **"Create VPC"**
2. Select **"VPC and more"** (auto-creates subnets, route tables, gateways)

### Settings:
| Parameter              | Value                    |
|------------------------|--------------------------|
| Name tag               | `docu-vault-vpc`         |
| IPv4 CIDR block        | `10.0.0.0/16`            |
| Number of AZs          | 2                        |
| Public subnets         | 2                        |
| Private subnets        | 2                        |
| NAT gateways           | In 1 AZ                 |
| VPC endpoints          | S3 Gateway               |

### Auto-Created Resources:
- **VPC**: `10.0.0.0/16`
- **Public Subnet 1**: `10.0.0.0/24` (AZ-1a)
- **Public Subnet 2**: `10.0.1.0/24` (AZ-1b)
- **Private Subnet 1**: `10.0.2.0/24` (AZ-1a)
- **Private Subnet 2**: `10.0.3.0/24` (AZ-1b)
- **Internet Gateway**: Attached to VPC
- **NAT Gateway**: In Public Subnet 1
- **Route Tables**: Public → IGW, Private → NAT
- **S3 Gateway Endpoint**: For private S3 access

---

## 2. Security Groups

### SG 1: ALB Security Group (`alb-sg`)
| Direction | Type   | Port  | Source       |
|-----------|--------|-------|--------------|
| Inbound   | HTTP   | 80    | 0.0.0.0/0   |
| Inbound   | HTTPS  | 443   | 0.0.0.0/0   |
| Outbound  | All    | All   | 0.0.0.0/0   |

### SG 2: EC2 Application Server (`ec2-app-sg`)
| Direction | Type       | Port  | Source                  |
|-----------|------------|-------|-------------------------|
| Inbound   | Custom TCP | 3000  | `alb-sg` (SG reference) |
| Inbound   | SSH        | 22    | Your IP (admin only)    |
| Outbound  | All        | All   | 0.0.0.0/0               |

### SG 3: Lambda Security Group (`lambda-sg`)
| Direction | Type         | Port  | Source                  |
|-----------|--------------|-------|-------------------------|
| Outbound  | MySQL/Aurora | 3306  | `rds-sg` (SG reference) |
| Outbound  | HTTPS        | 443   | 0.0.0.0/0               |

### SG 4: RDS Security Group (`rds-sg`)
| Direction | Type         | Port  | Source                     |
|-----------|--------------|-------|-------------------------|
| Inbound   | MySQL/Aurora | 3306  | `ec2-app-sg` (SG reference)|
| Inbound   | MySQL/Aurora | 3306  | `lambda-sg` (SG reference) |
| Outbound  | All          | All   | 0.0.0.0/0                  |

---

## 3. Subnet Placement Summary

| AWS Resource   | Subnet Type            | Reason                                       |
|----------------|------------------------|----------------------------------------------|
| ALB            | Public (both AZs)      | Internet-facing, receives client requests     |
| NAT Gateway    | Public Subnet 1        | Enables outbound internet for private subnets |
| EC2 (API)      | Private Subnet         | Protected; ALB routes traffic to it           |
| Lambda         | Private (both AZs)     | Needs VPC access for RDS                      |
| RDS            | Private (both AZs)     | DB subnet group requires multi-AZ             |

---

## 4. RDS Subnet Group

1. Go to **RDS Console** → **Subnet Groups** → **Create DB Subnet Group**
2. Name: `docu-vault-db-subnet-group`
3. VPC: `docu-vault-vpc`
4. Add both private subnets (from different AZs)
5. Click **Create**
