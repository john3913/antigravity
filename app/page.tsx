'use client';
import { useEffect, useRef, useState, useCallback } from 'react';

// ── Palette: Google Antigravity ──────────────────────────────────────────────
const C = {
  bg:      '#FFFFFF',
  bg2:     '#F8F9FA',
  bg3:     '#F1F3F4',
  bg4:     '#E8EAED',
  line:    'rgba(0,0,0,0.08)',
  lineStrg:'rgba(0,0,0,0.16)',
  text:    '#202124',
  text2:   '#3C4043',
  text3:   '#5F6368',
  text4:   '#9AA0A6',
  blue:    '#1A73E8',
  blueSoft:'rgba(26,115,232,0.08)',
  blueMid: 'rgba(26,115,232,0.18)',
  red:     '#EA4335',
  green:   '#34A853',
  yellow:  '#FBBC04',
  orange:  '#FA7B17',
};

// Tool palette
const TOOLS = [
  { id: 'terraform',   label: 'Terraform',   short: 'TF',   color: '#7B52F3', soft: 'rgba(123,82,243,0.1)', ext: '.tf'   },
  { id: 'cdk',         label: 'AWS CDK',      short: 'CDK',  color: '#FF9900', soft: 'rgba(255,153,0,0.1)',  ext: '.ts'   },
  { id: 'pulumi',      label: 'Pulumi',       short: 'PL',   color: '#F7BF2A', soft: 'rgba(247,191,42,0.1)', ext: '.ts'   },
  { id: 'kubernetes',  label: 'Kubernetes',   short: 'K8s',  color: '#326CE5', soft: 'rgba(50,108,229,0.1)', ext: '.yaml' },
] as const;
type ToolId = typeof TOOLS[number]['id'];

// ── Floating dots hero canvas (Google Antigravity style) ─────────────────────
function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);

    type Dot = { x: number; y: number; vx: number; vy: number; w: number; h: number; alpha: number };
    let dots: Dot[] = [];

    const init = () => {
      const W = canvas.width, H = canvas.height;
      dots = Array.from({ length: 90 }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28,
        w: 4 + Math.random() * 10, h: 3 + Math.random() * 6,
        alpha: 0.25 + Math.random() * 0.45,
      }));
    };
    init();

    const draw = () => {
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      dots.forEach(d => {
        ctx.save();
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = C.blue;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.w / 2, d.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        d.x += d.vx; d.y += d.vy;
        if (d.x < -20) d.x = W + 20;
        if (d.x > W + 20) d.x = -20;
        if (d.y < -20) d.y = H + 20;
        if (d.y > H + 20) d.y = -20;
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />;
}

// ── Antigravity "A" logo mark (rainbow gradient) ─────────────────────────────
function AGmark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 36 40" fill="none">
      <defs>
        <linearGradient id="ag-grad" x1="6" y1="38" x2="30" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="25%" stopColor="#34A853" />
          <stop offset="55%" stopColor="#FBBC04" />
          <stop offset="80%" stopColor="#FA7B17" />
          <stop offset="100%" stopColor="#EA4335" />
        </linearGradient>
      </defs>
      {/* A shape: two legs + crossbar */}
      <path d="M18 2 L6 38 L12 38 L15 29 L21 29 L24 38 L30 38 Z" fill="url(#ag-grad)" />
      <rect x="13.5" y="22" width="9" height="3.5" rx="1" fill="white" opacity="0.9" />
    </svg>
  );
}

// ── Code block ───────────────────────────────────────────────────────────────
function CodeBlock({ code, ext, lang }: { code: string; ext: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ borderRadius: 12, border: `1px solid ${C.line}`, overflow: 'hidden', background: '#FAFBFC' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', background: C.bg3, borderBottom: `1px solid ${C.line}` }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: C.text3, letterSpacing: '0.06em' }}>{lang ?? ext}</span>
        <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
          style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: copied ? C.green : C.blue, background: 'none', border: 'none', cursor: 'pointer', letterSpacing: '0.06em', fontWeight: 500 }}>
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
      <pre style={{ margin: 0, padding: '16px 18px', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.75, color: C.text2, overflowX: 'auto', maxHeight: 400 }}>{code}</pre>
    </div>
  );
}

// ── Graph canvas ─────────────────────────────────────────────────────────────
function GraphView({ nodes, edges }: { nodes: { id: string; label: string; type: string }[]; edges: [string,string][] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas || nodes.length === 0) return;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width = canvas.offsetWidth;
    const H = canvas.height = canvas.offsetHeight;
    const typeColor: Record<string,string> = { network: C.blue, compute: C.green, database: C.orange, storage: C.yellow, security: C.red, gateway: C.blue, dns: C.blue, config: C.text3, scaling: C.orange, subnet: '#7B52F3' };
    const N = nodes.length, cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.3;
    const pos: Record<string, { x: number; y: number }> = {};
    nodes.forEach((n, i) => {
      const a = N === 1 ? 0 : (i / N) * Math.PI * 2 - Math.PI / 2;
      pos[n.id] = N === 1 ? { x: cx, y: cy } : { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    });
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = C.bg2; ctx.fillRect(0, 0, W, H);
    edges.forEach(([a, b]) => {
      const pa = pos[a], pb = pos[b]; if (!pa || !pb) return;
      const g = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
      g.addColorStop(0, 'rgba(26,115,232,0.3)'); g.addColorStop(1, 'rgba(26,115,232,0.15)');
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
      ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.stroke();
      const angle = Math.atan2(pb.y - pa.y, pb.x - pa.x), ar = 22;
      ctx.beginPath();
      ctx.moveTo(pb.x - ar * Math.cos(angle - 0.36), pb.y - ar * Math.sin(angle - 0.36));
      ctx.lineTo(pb.x - ar * Math.cos(angle), pb.y - ar * Math.sin(angle));
      ctx.lineTo(pb.x - ar * Math.cos(angle + 0.36), pb.y - ar * Math.sin(angle + 0.36));
      ctx.strokeStyle = 'rgba(26,115,232,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    });
    nodes.forEach(n => {
      const p = pos[n.id]; if (!p) return;
      const col = typeColor[n.type] || C.blue;
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fillStyle = C.bg; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.text2; ctx.font = `500 10px var(--font-inter), system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.label, p.x, p.y + 32);
    });
  }, [nodes, edges]);
  return <canvas ref={ref} style={{ width: '100%', height: 240, borderRadius: 12, border: `1px solid ${C.line}`, display: 'block', background: C.bg2 }} />;
}

// ── IaC examples ─────────────────────────────────────────────────────────────
const EXAMPLES: Record<ToolId, { prompt: string; code: string; nodes: { id: string; label: string; type: string }[]; edges: [string,string][] }[]> = {
  terraform: [{
    prompt: 'VPC with public/private subnets across 2 AZs',
    code: `resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  tags = { Name = "hyperantigravity-vpc" }
}

resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.main.id
  cidr_block              = cidrsubnet("10.0.0.0/16", 8, count.index)
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet("10.0.0.0/16", 8, count.index + 10)
  availability_zone = data.aws_availability_zones.available.names[count.index]
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id
}

resource "aws_nat_gateway" "nat" {
  count         = 2
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id
}`,
    nodes: [{ id: 'igw', label: 'Internet GW', type: 'gateway' }, { id: 'vpc', label: 'VPC', type: 'network' }, { id: 'pub', label: 'Public Subnets', type: 'subnet' }, { id: 'nat', label: 'NAT GW', type: 'gateway' }, { id: 'priv', label: 'Private Subnets', type: 'subnet' }],
    edges: [['igw','vpc'],['vpc','pub'],['pub','nat'],['nat','priv']],
  },{
    prompt: 'Lambda + API Gateway + DynamoDB',
    code: `resource "aws_dynamodb_table" "items" {
  name         = "items"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"
  attribute { name = "id" type = "S" }
}

resource "aws_lambda_function" "api" {
  filename      = "function.zip"
  function_name = "api"
  role          = aws_iam_role.lambda.arn
  handler       = "index.handler"
  runtime       = "nodejs22.x"
  environment {
    variables = { TABLE_NAME = aws_dynamodb_table.items.name }
  }
}

resource "aws_apigatewayv2_api" "http" {
  name          = "api"
  protocol_type = "HTTP"
}`,
    nodes: [{ id: 'apigw', label: 'API GW', type: 'gateway' }, { id: 'lambda', label: 'Lambda', type: 'compute' }, { id: 'dynamo', label: 'DynamoDB', type: 'database' }, { id: 'iam', label: 'IAM Role', type: 'security' }],
    edges: [['apigw','lambda'],['lambda','dynamo'],['iam','lambda']],
  }],
  cdk: [{
    prompt: 'ECS Fargate + ALB + Aurora Serverless v2',
    code: `import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecsPatterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as rds from 'aws-cdk-lib/aws-rds';

export class AppStack extends cdk.Stack {
  constructor(scope: cdk.App, id: string) {
    super(scope, id);
    const vpc = new ec2.Vpc(this, 'Vpc', { maxAzs: 2 });
    const cluster = new ecs.Cluster(this, 'Cluster', { vpc });
    const db = new rds.DatabaseCluster(this, 'Db', {
      engine: rds.DatabaseClusterEngine.auroraPostgres({
        version: rds.AuroraPostgresEngineVersion.VER_16_2,
      }),
      serverlessV2MinCapacity: 0.5,
      serverlessV2MaxCapacity: 8,
      vpc,
    });
    const svc = new ecsPatterns.ApplicationLoadBalancedFargateService(this, 'Svc', {
      cluster,
      cpu: 512,
      memoryLimitMiB: 1024,
      desiredCount: 2,
      taskImageOptions: {
        image: ecs.ContainerImage.fromRegistry('node:22-alpine'),
        environment: { DB_HOST: db.clusterEndpoint.hostname },
      },
    });
    db.connections.allowDefaultPortFrom(svc.service);
  }
}`,
    nodes: [{ id: 'alb', label: 'ALB', type: 'gateway' }, { id: 'ecs', label: 'Fargate', type: 'compute' }, { id: 'aurora', label: 'Aurora PG', type: 'database' }, { id: 'vpc', label: 'VPC', type: 'network' }],
    edges: [['alb','ecs'],['ecs','aurora'],['vpc','ecs']],
  }],
  pulumi: [{
    prompt: 'S3 static site + CloudFront CDN',
    code: `import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

const bucket = new aws.s3.Bucket("site", {
  website: { indexDocument: "index.html" },
});

new aws.s3.BucketPolicy("policy", {
  bucket: bucket.id,
  policy: pulumi.all([bucket.id]).apply(([id]) =>
    JSON.stringify({
      Version: "2012-10-17",
      Statement: [{ Effect: "Allow", Principal: "*",
        Action: ["s3:GetObject"],
        Resource: [\`arn:aws:s3:::\${id}/*\`] }],
    })
  ),
});

const cdn = new aws.cloudfront.Distribution("cdn", {
  origins: [{ domainName: bucket.websiteEndpoint, originId: "s3" }],
  enabled: true,
  defaultCacheBehavior: {
    targetOriginId: "s3",
    viewerProtocolPolicy: "redirect-to-https",
    allowedMethods: ["GET","HEAD"],
    cachedMethods:  ["GET","HEAD"],
    forwardedValues: { queryString: false, cookies: { forward: "none" } },
    compress: true,
    defaultTtl: 86400,
  },
  restrictions: { geoRestriction: { restrictionType: "none" } },
  viewerCertificate: { cloudfrontDefaultCertificate: true },
});

export const url = pulumi.interpolate\`https://\${cdn.domainName}\`;`,
    nodes: [{ id: 'cf', label: 'CloudFront', type: 'network' }, { id: 's3', label: 'S3 Bucket', type: 'storage' }, { id: 'acm', label: 'ACM', type: 'security' }],
    edges: [['acm','cf'],['cf','s3']],
  }],
  kubernetes: [{
    prompt: 'Deployment + HPA + Ingress with TLS',
    code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: hyperantigravity
spec:
  replicas: 3
  selector:
    matchLabels: { app: hyperantigravity }
  template:
    metadata:
      labels: { app: hyperantigravity }
    spec:
      containers:
        - name: app
          image: ghcr.io/john3913/antigravity:latest
          ports: [{ containerPort: 8080 }]
          resources:
            requests: { cpu: "100m", memory: "128Mi" }
            limits:   { cpu: "500m", memory: "512Mi" }
          readinessProbe:
            httpGet: { path: /health, port: 8080 }
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: hyperantigravity-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: hyperantigravity
  minReplicas: 2
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: hyperantigravity-ingress
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
  tls:
    - hosts: [hyperantigravity.dev]
      secretName: hyperantigravity-tls
  rules:
    - host: hyperantigravity.dev
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service: { name: hyperantigravity-svc, port: { number: 80 } }`,
    nodes: [{ id: 'ingress', label: 'Ingress', type: 'gateway' }, { id: 'svc', label: 'Service', type: 'network' }, { id: 'deploy', label: 'Deployment', type: 'compute' }, { id: 'hpa', label: 'HPA', type: 'scaling' }],
    edges: [['ingress','svc'],['svc','deploy'],['hpa','deploy']],
  }],
};

// ── Pattern library ──────────────────────────────────────────────────────────
const PATTERNS = [
  { id:'p1',  tool:'terraform',  cat:'Networking',    title:'Multi-AZ VPC',         desc:'VPC + public/private subnets, NAT GWs, IGW, and route tables',         tags:['vpc','aws','ha']          },
  { id:'p2',  tool:'terraform',  cat:'Compute',       title:'Lambda + API GW HTTP',  desc:'API Gateway V2 HTTP API with Lambda integration and IAM auth',          tags:['lambda','serverless']     },
  { id:'p3',  tool:'terraform',  cat:'Database',      title:'RDS PostgreSQL Multi-AZ',desc:'RDS Postgres with Multi-AZ, parameter group, KMS encryption',         tags:['rds','postgres','encrypt'] },
  { id:'p4',  tool:'terraform',  cat:'Security',      title:'KMS CMK + Auto-Rotate', desc:'Customer-managed KMS key with automatic rotation and resource policy',   tags:['kms','security']          },
  { id:'p5',  tool:'terraform',  cat:'Observability', title:'CloudWatch + Alarms',   desc:'Log groups, metric filters, dashboards, and SNS alarm notifications',    tags:['cloudwatch','monitoring'] },
  { id:'p6',  tool:'cdk',        cat:'Compute',       title:'ECS Fargate + ALB',     desc:'Fargate service behind ALB with auto-scaling and health checks',         tags:['ecs','fargate','cdk']     },
  { id:'p7',  tool:'cdk',        cat:'CI/CD',         title:'CodePipeline Stack',    desc:'Source→Build→Deploy with CodeCommit, CodeBuild, ECS deploy action',      tags:['cicd','pipeline']         },
  { id:'p8',  tool:'cdk',        cat:'Serverless',    title:'EventBridge + Lambda',  desc:'Event-driven pattern with custom EventBus, Lambda consumer, SQS DLQ',    tags:['events','lambda']         },
  { id:'p9',  tool:'pulumi',     cat:'CDN',           title:'CloudFront + S3 CDN',   desc:'S3 static site with CloudFront distribution, HTTPS, cache policies',     tags:['s3','cloudfront','cdn']   },
  { id:'p10', tool:'pulumi',     cat:'GCP',           title:'Cloud Run + GLB',       desc:'Cloud Run service behind Global Load Balancer with Cloud Armor WAF',      tags:['gcp','cloudrun','waf']    },
  { id:'p11', tool:'kubernetes', cat:'Workloads',     title:'Deployment + HPA + PDB',desc:'Deployment with HPA, PodDisruptionBudget, readiness/liveness probes',    tags:['k8s','hpa','resilience']  },
  { id:'p12', tool:'kubernetes', cat:'Networking',    title:'Ingress + cert-manager', desc:'NGINX Ingress with cert-manager TLS, rate limiting, CORS annotations',  tags:['ingress','tls','nginx']   },
];

// ── Google Antigravity Global Deploy IaC ─────────────────────────────────────
const GCP_REGIONS = [
  { id:'us-central1',      label:'Iowa',       lat: 41.8, lng: -93.0,  flag:'🇺🇸' },
  { id:'us-east1',         label:'S. Carolina', lat: 33.8, lng: -81.2,  flag:'🇺🇸' },
  { id:'us-west1',         label:'Oregon',     lat: 45.5, lng:-122.7,  flag:'🇺🇸' },
  { id:'europe-west1',     label:'Belgium',    lat: 50.4, lng:   3.7,  flag:'🇧🇪' },
  { id:'europe-west2',     label:'London',     lat: 51.5, lng:  -0.1,  flag:'🇬🇧' },
  { id:'asia-northeast1',  label:'Tokyo',      lat: 35.7, lng: 139.7,  flag:'🇯🇵' },
  { id:'asia-southeast1',  label:'Singapore',  lat:  1.3, lng: 103.8,  flag:'🇸🇬' },
  { id:'australia-southeast1',label:'Sydney',  lat:-33.9, lng: 151.2,  flag:'🇦🇺' },
  { id:'southamerica-east1',label:'São Paulo', lat:-23.5, lng: -46.6,  flag:'🇧🇷' },
];

const GLOBAL_TF = (regions: string[]) => `# ─── Hyper Antigravity — Global Deploy via GCP ──────────────────
# Terraform for Cloud Run + Global Load Balancer + CDN + Armor + DNS

terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 6.0" }
  }
}

provider "google" {
  project = var.project_id
  region  = "us-central1"
}

variable "project_id" { description = "GCP Project ID" }
variable "domain"     { default     = "hyperantigravity.dev" }

# ── Cloud Run services (one per region) ──────────────────────────
${regions.map(r => `resource "google_cloud_run_v2_service" "${r.replace(/-/g, '_')}" {
  name     = "hyperantigravity"
  location = "${r}"
  ingress  = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  template {
    scaling { min_instance_count = 1, max_instance_count = 20 }
    containers {
      image = "gcr.io/\${var.project_id}/hyperantigravity:latest"
      ports { container_port = 8080 }
      resources { limits = { cpu = "1", memory = "512Mi" } }
      liveness_probe  { http_get { path = "/health" } }
      startup_probe   { http_get { path = "/ready"  } }
    }
  }
}`).join('\n\n')}

# ── Network Endpoint Groups ───────────────────────────────────────
${regions.map(r => `resource "google_compute_region_network_endpoint_group" "${r.replace(/-/g, '_')}_neg" {
  name                  = "hyperantigravity-${r}-neg"
  network_endpoint_type = "SERVERLESS"
  region                = "${r}"
  cloud_run { service = google_cloud_run_v2_service.${r.replace(/-/g, '_')}.name }
}`).join('\n\n')}

# ── Backend Service (Global Load Balancer) ────────────────────────
resource "google_compute_backend_service" "antigravity" {
  name                  = "hyperantigravity-backend"
  protocol              = "HTTPS"
  timeout_sec           = 30
  enable_cdn            = true
  load_balancing_scheme = "EXTERNAL_MANAGED"
  security_policy       = google_compute_security_policy.armor.id

  cdn_policy {
    cache_mode                   = "CACHE_ALL_STATIC"
    default_ttl                  = 86400
    max_ttl                      = 31536000
    client_ttl                   = 3600
    serve_while_stale            = 86400
    negative_caching             = true
    signed_url_cache_max_age_sec = 7200
  }

${regions.map(r => `  backend {
    group = google_compute_region_network_endpoint_group.${r.replace(/-/g, '_')}_neg.id
  }`).join('\n')}
}

# ── URL Map + HTTPS Proxy + Forwarding Rule ───────────────────────
resource "google_compute_url_map" "antigravity" {
  name            = "hyperantigravity-url-map"
  default_service = google_compute_backend_service.antigravity.id
}

resource "google_compute_managed_ssl_certificate" "antigravity" {
  name    = "hyperantigravity-ssl"
  managed { domains = [var.domain, "www.\${var.domain}"] }
}

resource "google_compute_target_https_proxy" "antigravity" {
  name             = "hyperantigravity-https-proxy"
  url_map          = google_compute_url_map.antigravity.id
  ssl_certificates = [google_compute_managed_ssl_certificate.antigravity.id]
}

resource "google_compute_global_forwarding_rule" "antigravity" {
  name                  = "hyperantigravity-forwarding-rule"
  target                = google_compute_target_https_proxy.antigravity.id
  port_range            = "443"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  ip_address            = google_compute_global_address.antigravity.address
}

resource "google_compute_global_address" "antigravity" {
  name = "hyperantigravity-ip"
}

# ── Cloud Armor WAF ───────────────────────────────────────────────
resource "google_compute_security_policy" "armor" {
  name = "hyperantigravity-armor"
  rule {
    action   = "deny(403)"
    priority = 1000
    match {
      expr { expression = "evaluatePreconfiguredExpr('sqli-v33-stable')" }
    }
  }
  rule {
    action   = "deny(403)"
    priority = 2000
    match {
      expr { expression = "evaluatePreconfiguredExpr('xss-v33-stable')" }
    }
  }
  rule {
    action   = "allow"
    priority = 2147483647
    match { versioned_expr = "SRC_IPS_V1"
            config { src_ip_ranges = ["*"] } }
  }
}

# ── Cloud DNS ─────────────────────────────────────────────────────
resource "google_dns_managed_zone" "antigravity" {
  name     = "hyperantigravity"
  dns_name = "\${var.domain}."
}

resource "google_dns_record_set" "a" {
  name         = "\${var.domain}."
  type         = "A"
  ttl          = 300
  managed_zone = google_dns_managed_zone.antigravity.name
  rrdatas      = [google_compute_global_address.antigravity.address]
}

# ── Outputs ───────────────────────────────────────────────────────
output "global_ip"  { value = google_compute_global_address.antigravity.address }
output "dns_servers" { value = google_dns_managed_zone.antigravity.name_servers }
`;

const GITHUB_ACTIONS = `name: Deploy Hyper Antigravity

on:
  push:
    branches: [main]

env:
  PROJECT_ID: \${{ secrets.GCP_PROJECT_ID }}
  IMAGE: gcr.io/\${{ secrets.GCP_PROJECT_ID }}/hyperantigravity

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write

    steps:
      - uses: actions/checkout@v4

      - id: auth
        uses: google-github-actions/auth@v2
        with:
          workload_identity_provider: \${{ secrets.WIF_PROVIDER }}
          service_account: \${{ secrets.WIF_SERVICE_ACCOUNT }}

      - uses: google-github-actions/setup-gcloud@v2

      - name: Build & push image
        run: |
          gcloud builds submit --tag \$IMAGE:\$GITHUB_SHA

      - name: Deploy to all regions
        run: |
          REGIONS=(us-central1 us-east1 europe-west1 europe-west2 asia-northeast1)
          for region in "\${REGIONS[@]}"; do
            gcloud run deploy hyperantigravity \\
              --image \$IMAGE:\$GITHUB_SHA \\
              --region \$region \\
              --quiet
          done

      - name: Apply Terraform
        uses: hashicorp/setup-terraform@v3
        with:
          terraform_version: "1.9.0"
      - run: |
          terraform init
          terraform apply -auto-approve \\
            -var="project_id=\$PROJECT_ID"
        working-directory: ./infra
`;

// ── Canvas (visual builder) ───────────────────────────────────────────────────
const RTYPES = [
  { id:'compute',  label:'Compute',  icon:'▣', color:C.green,  desc:'Lambda / ECS / Cloud Run' },
  { id:'network',  label:'Network',  icon:'◇', color:C.blue,   desc:'VPC / Subnet / Load Balancer' },
  { id:'database', label:'Database', icon:'○', color:C.orange, desc:'RDS / DynamoDB / Cloud SQL' },
  { id:'storage',  label:'Storage',  icon:'▷', color:C.yellow, desc:'S3 / GCS / EFS' },
  { id:'security', label:'Security', icon:'◈', color:C.red,    desc:'IAM / KMS / Armor' },
  { id:'gateway',  label:'Gateway',  icon:'⬡', color:'#7B52F3',desc:'API GW / CloudFront / GLB' },
];
type RType = typeof RTYPES[number]['id'];
type CNode = { id: string; type: RType; label: string; x: number; y: number };
type CEdge = { from: string; to: string };
let nodeCounter = 1;

// ── Shared primitives ────────────────────────────────────────────────────────
function Pill({ label, color, soft }: { label: string; color: string; soft: string }) {
  return <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 500, color, background: soft, border: `1px solid ${color}35`, borderRadius: 5, padding: '3px 9px', letterSpacing: '0.04em' }}>{label}</span>;
}

type Tab = 'generator' | 'visualizer' | 'patterns' | 'canvas' | 'global';

// ── Generator tab ─────────────────────────────────────────────────────────────
function GeneratorTab() {
  const [tool, setTool] = useState<ToolId>('terraform');
  const [idx, setIdx] = useState(0);
  const examples = EXAMPLES[tool];
  const ex = examples[idx] ?? examples[0];
  const tc = TOOLS.find(t => t.id === tool)!;
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        {TOOLS.map(t => (
          <button key={t.id} onClick={() => { setTool(t.id); setIdx(0); }}
            style={{ padding:'8px 18px', borderRadius:20, border:`1.5px solid ${tool===t.id ? t.color : C.line}`, background:tool===t.id ? t.soft : C.bg, color:tool===t.id ? t.color : C.text3, fontFamily:'var(--font-inter)', fontSize:13, fontWeight:500, cursor:'pointer', transition:'all 0.15s' }}>
            {t.label}
          </button>
        ))}
      </div>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        {examples.map((e, i) => (
          <button key={i} onClick={() => setIdx(i)}
            style={{ padding:'7px 14px', borderRadius:8, border:`1px solid ${idx===i ? tc.color : C.line}`, background:idx===i ? tc.soft : C.bg2, color:idx===i ? tc.color : C.text3, fontSize:13, cursor:'pointer', transition:'all 0.12s' }}>
            {e.prompt.length > 44 ? e.prompt.slice(0,44)+'…' : e.prompt}
          </button>
        ))}
      </div>
      <div style={{ padding:'12px 16px', borderRadius:10, background:C.bg2, border:`1px solid ${C.line}`, fontSize:14, color:C.text2 }}>
        <span style={{ fontFamily:'var(--font-mono)', fontSize:10, color:tc.color, letterSpacing:'0.08em', marginRight:10 }}>PROMPT</span>
        {ex.prompt}
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4 }}>Resource graph</div>
          <GraphView nodes={ex.nodes} edges={ex.edges} />
        </div>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4 }}>Generated code</div>
          <CodeBlock code={ex.code} ext={tc.ext} lang={tc.label} />
        </div>
      </div>
    </div>
  );
}

// ── Visualizer tab ────────────────────────────────────────────────────────────
function parseIaC(code: string) {
  const nodes: { id: string; label: string; type: string }[] = [];
  const edges: [string,string][] = [];
  const seen = new Set<string>();
  const add = (id: string, label: string, type: string) => { if (!seen.has(id)) { seen.add(id); nodes.push({ id, label, type }); } };
  code.split('\n').forEach(line => {
    const tf = line.trim().match(/^resource\s+"([^"]+)"\s+"([^"]+)"/);
    if (tf) {
      const tmap: Record<string,string> = { aws_vpc:'network', aws_subnet:'network', aws_lambda_function:'compute', aws_dynamodb_table:'database', aws_rds_instance:'database', aws_s3_bucket:'storage', aws_iam_role:'security', aws_kms_key:'security', aws_apigatewayv2_api:'gateway', aws_internet_gateway:'gateway', aws_nat_gateway:'gateway', google_cloud_run_v2_service:'compute', google_compute_backend_service:'gateway', google_compute_security_policy:'security', google_dns_managed_zone:'dns' };
      const t = Object.entries(tmap).find(([k]) => tf[1].startsWith(k))?.[1] || 'compute';
      add(tf[2], tf[1].replace(/^(aws|google)_/, '').replace(/_/g,' '), t);
    }
    const k8s = line.trim().match(/^kind:\s*(\w+)/);
    if (k8s) { const km: Record<string,string>={Deployment:'compute',Service:'network',Ingress:'gateway',ConfigMap:'config',HorizontalPodAutoscaler:'scaling',StatefulSet:'database'}; add(k8s[1].toLowerCase(), k8s[1], km[k8s[1]]||'compute'); }
    const pl = line.trim().match(/new\s+(?:aws|google)\.(\w+)\.(\w+)\s*\(/);
    if (pl) { const pm: Record<string,string>={Bucket:'storage',Distribution:'network',Function:'compute',Table:'database',Cluster:'compute'}; add(pl[2].toLowerCase(), pl[2], pm[pl[2]]||'compute'); }
  });
  for (let i=0;i<nodes.length-1;i++) edges.push([nodes[i].id, nodes[i+1].id]);
  return { nodes, edges };
}

const EXAMPLE_CODE = `resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}
resource "aws_subnet" "public" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.0.1.0/24"
}
resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id
}
resource "aws_lambda_function" "api" {
  function_name = "my-api"
  role          = aws_iam_role.lambda.arn
}
resource "aws_iam_role" "lambda" {
  name = "lambda-role"
}`;

function VisualizerTab() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<{ nodes: { id:string; label:string; type:string }[]; edges:[string,string][] }|null>(null);
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <span style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4 }}>Paste IaC code</span>
            <button onClick={() => setInput(EXAMPLE_CODE)} style={{ fontFamily:'var(--font-mono)', fontSize:10, color:C.blue, background:'none', border:`1px solid ${C.blueMid}`, borderRadius:6, padding:'3px 10px', cursor:'pointer' }}>Load example</button>
          </div>
          <textarea value={input} onChange={e => setInput(e.target.value)} placeholder="Paste Terraform, CDK, Pulumi, or Kubernetes…"
            style={{ height:300, padding:'12px 14px', background:C.bg2, border:`1px solid ${C.line}`, borderRadius:10, color:C.text, fontFamily:'var(--font-mono)', fontSize:12, lineHeight:1.7, outline:'none', resize:'vertical' }} />
          <button onClick={() => setResult(parseIaC(input))}
            style={{ padding:'10px', borderRadius:10, background:C.blue, border:'none', color:'#fff', fontFamily:'var(--font-inter)', fontSize:13, fontWeight:600, cursor:'pointer' }}>
            Visualize →
          </button>
        </div>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <span style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4 }}>Resource graph</span>
          {result ? (
            <>
              <GraphView nodes={result.nodes} edges={result.edges} />
              <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginTop:4 }}>
                {result.nodes.map(n => <span key={n.id} style={{ fontFamily:'var(--font-mono)', fontSize:10, color:C.text3, background:C.bg2, border:`1px solid ${C.line}`, borderRadius:5, padding:'2px 8px' }}>{n.label}</span>)}
              </div>
              <div style={{ fontFamily:'var(--font-mono)', fontSize:10, color:C.text4 }}>{result.nodes.length} resources · {result.edges.length} connections</div>
            </>
          ) : (
            <div style={{ height:240, borderRadius:12, background:C.bg2, border:`1px solid ${C.line}`, display:'flex', alignItems:'center', justifyContent:'center', color:C.text4, fontFamily:'var(--font-mono)', fontSize:11 }}>Paste code and click Visualize</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Patterns tab ──────────────────────────────────────────────────────────────
function PatternsTab() {
  const [toolFilter, setToolFilter] = useState<string|null>(null);
  const [search, setSearch] = useState('');
  const filtered = PATTERNS.filter(p => (!toolFilter||p.tool===toolFilter) && (!search||p.title.toLowerCase().includes(search.toLowerCase())||p.desc.toLowerCase().includes(search.toLowerCase())||p.tags.some(t=>t.includes(search.toLowerCase()))));
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <div style={{ display:'flex', gap:10, flexWrap:'wrap', alignItems:'center' }}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search patterns…"
          style={{ flex:1, minWidth:180, padding:'9px 14px', background:C.bg2, border:`1px solid ${C.line}`, borderRadius:10, color:C.text, fontFamily:'var(--font-inter)', fontSize:13.5, outline:'none' }} />
        <div style={{ display:'flex', gap:6 }}>
          {[null,...TOOLS.map(t=>t.id)].map((id, i) => {
            const tc = TOOLS.find(t=>t.id===id);
            const active = toolFilter===id;
            return <button key={i} onClick={()=>setToolFilter(id===toolFilter?null:id)}
              style={{ padding:'7px 14px', borderRadius:20, border:`1.5px solid ${active?(tc?.color||C.blue):C.line}`, background:active?(tc?.soft||C.blueSoft):C.bg, color:active?(tc?.color||C.blue):C.text3, fontFamily:'var(--font-inter)', fontSize:12, fontWeight:500, cursor:'pointer', transition:'all 0.12s' }}>
              {id===null?'All':TOOLS.find(t=>t.id===id)?.short}
            </button>;
          })}
        </div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(270px,1fr))', gap:12 }}>
        {filtered.map(p => {
          const tc = TOOLS.find(t=>t.id===p.tool)!;
          return (
            <div key={p.id} style={{ padding:'20px', borderRadius:14, background:C.bg, border:`1px solid ${C.line}`, display:'flex', flexDirection:'column', gap:12, transition:'all 0.15s', cursor:'default' }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=tc.color+'60';e.currentTarget.style.boxShadow='0 4px 20px rgba(0,0,0,0.08)';e.currentTarget.style.transform='translateY(-2px)';}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor=C.line;e.currentTarget.style.boxShadow='';e.currentTarget.style.transform='';}}>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                <Pill label={tc.label} color={tc.color} soft={tc.soft} />
                <div style={{ fontSize:15, fontWeight:600, color:C.text, marginTop:4 }}>{p.title}</div>
                <div style={{ fontFamily:'var(--font-mono)', fontSize:9.5, color:C.text4, letterSpacing:'0.06em' }}>{p.cat}</div>
              </div>
              <div style={{ fontSize:13, color:C.text3, lineHeight:1.65 }}>{p.desc}</div>
              <div style={{ display:'flex', gap:5, flexWrap:'wrap' }}>
                {p.tags.map(tag => <span key={tag} style={{ fontFamily:'var(--font-mono)', fontSize:9.5, color:C.text4, background:C.bg3, border:`1px solid ${C.line}`, borderRadius:4, padding:'2px 7px' }}>{tag}</span>)}
              </div>
              <button style={{ padding:'7px', borderRadius:8, background:'none', border:`1px solid ${tc.color}50`, color:tc.color, fontFamily:'var(--font-inter)', fontSize:12, fontWeight:500, cursor:'pointer', transition:'background 0.12s' }}
                onMouseEnter={e=>e.currentTarget.style.background=tc.soft}
                onMouseLeave={e=>e.currentTarget.style.background='none'}>
                Use pattern →
              </button>
            </div>
          );
        })}
      </div>
      {filtered.length===0 && <div style={{ padding:'60px 0', textAlign:'center', color:C.text4, fontFamily:'var(--font-mono)', fontSize:11 }}>No patterns match &ldquo;{search}&rdquo;</div>}
    </div>
  );
}

// ── Canvas tab ────────────────────────────────────────────────────────────────
function CanvasTab() {
  const [nodes, setNodes] = useState<CNode[]>([]);
  const [edges, setEdges] = useState<CEdge[]>([]);
  const [dragging, setDragging] = useState<string|null>(null);
  const [offset, setOffset] = useState({ x:0, y:0 });
  const [connecting, setConnecting] = useState<string|null>(null);
  const [selected, setSelected] = useState<string|null>(null);

  const addNode = useCallback((type: RType) => {
    const id = `n${nodeCounter++}`;
    const rt = RTYPES.find(r=>r.id===type)!;
    setNodes(ns => [...ns, { id, type, label:rt.label, x:120+Math.random()*300, y:80+Math.random()*200 }]);
  }, []);

  const onMouseDown = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (connecting) { if(connecting!==id) setEdges(es=>[...es,{from:connecting,to:id}]); setConnecting(null); return; }
    setSelected(id);
    const n = nodes.find(n=>n.id===id)!;
    setDragging(id); setOffset({ x:e.clientX-n.x, y:e.clientY-n.y });
  };
  const onMouseMove = (e: React.MouseEvent) => { if(dragging) setNodes(ns=>ns.map(n=>n.id===dragging?{...n,x:e.clientX-offset.x,y:e.clientY-offset.y}:n)); };
  const removeNode = (id: string) => { setNodes(ns=>ns.filter(n=>n.id!==id)); setEdges(es=>es.filter(e=>e.from!==id&&e.to!==id)); if(selected===id) setSelected(null); };

  return (
    <div style={{ display:'flex', gap:14 }}>
      <div style={{ width:170, flexShrink:0, display:'flex', flexDirection:'column', gap:8 }}>
        <div style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4, marginBottom:4 }}>Add Resource</div>
        {RTYPES.map(rt => (
          <button key={rt.id} onClick={() => addNode(rt.id as RType)}
            style={{ padding:'9px 12px', borderRadius:10, background:C.bg2, border:`1px solid ${C.line}`, color:C.text2, display:'flex', alignItems:'center', gap:9, cursor:'pointer', transition:'all 0.12s', textAlign:'left' }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor=rt.color;e.currentTarget.style.background=`${rt.color}10`;}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor=C.line;e.currentTarget.style.background=C.bg2;}}>
            <span style={{ color:rt.color, fontSize:14, fontWeight:600 }}>{rt.icon}</span>
            <div><div style={{ fontSize:12.5, fontWeight:500 }}>{rt.label}</div><div style={{ fontSize:10, color:C.text4, marginTop:1 }}>{rt.desc}</div></div>
          </button>
        ))}
        <div style={{ height:1, background:C.line, margin:'4px 0' }} />
        <button onClick={() => { setNodes([]); setEdges([]); setConnecting(null); setSelected(null); }}
          style={{ padding:'7px', borderRadius:8, background:'none', border:`1px solid ${C.line}`, color:C.text3, fontFamily:'var(--font-inter)', fontSize:12, cursor:'pointer' }}>Clear</button>
        <div style={{ fontFamily:'var(--font-mono)', fontSize:9.5, color:C.text4, lineHeight:1.65 }}>Drag nodes · click Wire → click another to connect · right-click to remove</div>
      </div>

      <div onMouseMove={onMouseMove} onMouseUp={() => setDragging(null)} onClick={() => setSelected(null)}
        style={{ flex:1, height:480, borderRadius:14, background:C.bg2, border:`1px solid ${C.line}`, position:'relative', overflow:'hidden', cursor:connecting?'crosshair':'default' }}>
        <svg style={{ position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none' }}>
          <defs>
            <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(0,0,0,0.04)" strokeWidth="0.5" />
            </pattern>
            <linearGradient id="eg" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={C.blue} />
              <stop offset="100%" stopColor="#7B52F3" />
            </linearGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          {edges.map((edge, i) => {
            const a = nodes.find(n=>n.id===edge.from), b = nodes.find(n=>n.id===edge.to);
            if(!a||!b) return null;
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="url(#eg)" strokeWidth="1.5" opacity="0.6" />;
          })}
        </svg>
        {nodes.length===0 && (
          <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:8, pointerEvents:'none' }}>
            <div style={{ fontSize:13, color:C.text4 }}>Add resources from the left panel</div>
            <div style={{ fontFamily:'var(--font-mono)', fontSize:10, color:C.text4, opacity:0.6 }}>Drag to arrange · Wire to connect</div>
          </div>
        )}
        {nodes.map(node => {
          const rt = RTYPES.find(r=>r.id===node.type)!;
          const isSel = selected===node.id;
          return (
            <div key={node.id} onMouseDown={e=>onMouseDown(e,node.id)} onContextMenu={e=>{e.preventDefault();removeNode(node.id);}}
              style={{ position:'absolute', left:node.x-36, top:node.y-36, width:72, height:72, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:4, userSelect:'none', cursor:dragging===node.id?'grabbing':'grab' }}>
              <div style={{ width:44, height:44, borderRadius:12, background:C.bg, border:`2px solid ${isSel?rt.color:`${rt.color}55`}`, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:isSel?`0 0 0 3px ${rt.color}20`:'none', transition:'all 0.15s' }}>
                <span style={{ fontSize:18, color:rt.color }}>{rt.icon}</span>
              </div>
              <span style={{ fontFamily:'var(--font-mono)', fontSize:9, color:isSel?rt.color:C.text4, whiteSpace:'nowrap' }}>{node.label}</span>
              {isSel && (
                <button onClick={e=>{e.stopPropagation();setConnecting(connecting===node.id?null:node.id);}}
                  style={{ position:'absolute', top:-6, right:-28, fontFamily:'var(--font-mono)', fontSize:8, color:connecting===node.id?C.blue:C.text4, background:C.bg, border:`1px solid ${connecting===node.id?C.blue:C.line}`, borderRadius:4, padding:'2px 5px', cursor:'pointer' }}>
                  {connecting===node.id?'WIRING':'WIRE'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Global Deploy tab ─────────────────────────────────────────────────────────
function GlobalTab() {
  const [selectedRegions, setSelectedRegions] = useState<string[]>(['us-central1','europe-west1','asia-northeast1']);
  const [activeCode, setActiveCode] = useState<'terraform'|'cicd'>('terraform');

  const toggleRegion = (id: string) => setSelectedRegions(rs => rs.includes(id) ? rs.filter(r=>r!==id) : [...rs,id]);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:28 }}>

      {/* header */}
      <div style={{ display:'flex', alignItems:'flex-start', gap:16 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <AGmark size={32} />
            <div>
              <div style={{ fontSize:20, fontWeight:700, color:C.text, letterSpacing:'-0.02em' }}>Google Antigravity — Global Deploy</div>
              <div style={{ fontSize:13.5, color:C.text3 }}>Generate IaC to host Antigravity as a globally distributed GCP application</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ height:1, background:C.line }} />

      {/* architecture overview */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:10 }}>
        {[
          { label:'Cloud Run', desc:'Autoscaling containers in each selected region', color:C.blue },
          { label:'Global Load Balancer', desc:'Anycast IP with geo-routing to nearest region', color:C.green },
          { label:'Cloud CDN', desc:'Edge caching for static assets — 146 PoPs globally', color:C.orange },
          { label:'Cloud Armor', desc:'WAF with SQLi, XSS, and DDoS protection rules', color:C.red },
          { label:'Managed SSL', desc:'Auto-provisioned and auto-renewed TLS certificate', color:'#7B52F3' },
          { label:'Cloud DNS', desc:'Authoritative DNS zone with automatic A record', color:C.text3 },
        ].map(card => (
          <div key={card.label} style={{ padding:'16px', borderRadius:12, background:C.bg2, border:`1px solid ${C.line}` }}>
            <div style={{ width:8, height:8, borderRadius:'50%', background:card.color, marginBottom:8 }} />
            <div style={{ fontSize:13.5, fontWeight:600, color:C.text }}>{card.label}</div>
            <div style={{ fontSize:12, color:C.text3, lineHeight:1.6, marginTop:4 }}>{card.desc}</div>
          </div>
        ))}
      </div>

      {/* region selector */}
      <div>
        <div style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4, marginBottom:12 }}>Select deployment regions ({selectedRegions.length} selected)</div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {GCP_REGIONS.map(r => {
            const active = selectedRegions.includes(r.id);
            return (
              <button key={r.id} onClick={() => toggleRegion(r.id)}
                style={{ padding:'8px 16px', borderRadius:20, border:`1.5px solid ${active?C.blue:C.line}`, background:active?C.blueSoft:C.bg, color:active?C.blue:C.text3, display:'flex', alignItems:'center', gap:7, fontFamily:'var(--font-inter)', fontSize:12.5, fontWeight:active?600:400, cursor:'pointer', transition:'all 0.15s' }}>
                <span>{r.flag}</span>
                <span>{r.label}</span>
                <span style={{ fontFamily:'var(--font-mono)', fontSize:9, color:active?C.blue:C.text4 }}>{r.id.split('-').map(w=>w[0]).join('').toUpperCase()}</span>
              </button>
            );
          })}
        </div>
        {selectedRegions.length === 0 && <div style={{ marginTop:10, fontSize:12.5, color:C.red }}>Select at least one region to generate IaC</div>}
      </div>

      {/* code tabs */}
      {selectedRegions.length > 0 && (
        <div>
          <div style={{ display:'flex', gap:0, borderBottom:`1px solid ${C.line}`, marginBottom:16 }}>
            {(['terraform','cicd'] as const).map(tab => (
              <button key={tab} onClick={() => setActiveCode(tab)}
                style={{ padding:'10px 20px', background:'none', border:'none', borderBottom:`2px solid ${activeCode===tab?C.blue:'transparent'}`, color:activeCode===tab?C.blue:C.text3, fontFamily:'var(--font-inter)', fontSize:13.5, fontWeight:activeCode===tab?600:400, cursor:'pointer', marginBottom:-1, transition:'all 0.15s' }}>
                {tab==='terraform' ? 'Terraform (GCP)' : 'GitHub Actions CI/CD'}
              </button>
            ))}
          </div>
          {activeCode==='terraform' ? (
            <CodeBlock code={GLOBAL_TF(selectedRegions)} ext=".tf" lang={`Terraform · ${selectedRegions.length} region${selectedRegions.length>1?'s':''} · Cloud Run + GLB + CDN + Armor + DNS`} />
          ) : (
            <CodeBlock code={GITHUB_ACTIONS} ext=".yml" lang="GitHub Actions · build → push → multi-region deploy → Terraform apply" />
          )}
        </div>
      )}

      {/* cost estimate */}
      {selectedRegions.length > 0 && (
        <div style={{ padding:'20px 24px', borderRadius:14, background:C.bg2, border:`1px solid ${C.line}` }}>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4, marginBottom:12 }}>Estimated monthly cost ({selectedRegions.length} region{selectedRegions.length>1?'s':''})</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', gap:12 }}>
            {[
              { label:'Cloud Run (min 1 instance)', cost: `$${(selectedRegions.length * 8.5).toFixed(0)}/mo` },
              { label:'Cloud CDN egress (1TB)', cost:'~$8/mo' },
              { label:'Cloud Armor', cost:`$${(5 + selectedRegions.length * 0.75).toFixed(2)}/mo` },
              { label:'Global Load Balancer', cost:'$18/mo' },
              { label:'Cloud DNS', cost:'$0.60/mo' },
              { label:'Total estimate', cost:`$${(selectedRegions.length * 8.5 + 8 + 5 + selectedRegions.length*0.75 + 18 + 0.6).toFixed(0)}/mo`, bold:true },
            ].map(item => (
              <div key={item.label} style={{ display:'flex', flexDirection:'column', gap:2 }}>
                <div style={{ fontSize:12, color:C.text3 }}>{item.label}</div>
                <div style={{ fontFamily:'var(--font-mono)', fontSize:14, fontWeight:item.bold?700:400, color:item.bold?C.blue:C.text }}>{item.cost}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop:14, fontSize:11.5, color:C.text4, lineHeight:1.6 }}>Estimates assume 1 minimum Cloud Run instance per region, 1TB CDN egress, and standard pricing. Actual costs vary with traffic. Use <span style={{ fontFamily:'var(--font-mono)' }}>gcloud billing</span> for live estimates.</div>
        </div>
      )}

      {/* maintenance runbook */}
      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
        <div style={{ fontFamily:'var(--font-mono)', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:C.text4 }}>Maintenance operations</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))', gap:10 }}>
          {[
            { op:'Deploy new version', cmd:'git push origin main  # triggers CI/CD',                   color:C.green  },
            { op:'Add a region',       cmd:'Edit selectedRegions → re-apply Terraform',                color:C.blue   },
            { op:'Roll back',          cmd:'gcloud run services update-traffic hyperantigravity \\\n  --to-revisions=PREV=100 --region=REGION', color:C.orange },
            { op:'View logs',          cmd:'gcloud logging read "resource.type=cloud_run_revision" \\\n  --project=PROJECT_ID --limit=50', color:C.text3  },
            { op:'Check latency',      cmd:'gcloud compute url-maps import hyperantigravity-url-map',  color:'#7B52F3' },
            { op:'Update Armor rules', cmd:'terraform apply -target=google_compute_security_policy.armor', color:C.red },
          ].map(item => (
            <div key={item.op} style={{ padding:'14px 16px', borderRadius:10, background:C.bg2, border:`1px solid ${C.line}` }}>
              <div style={{ fontSize:13, fontWeight:500, color:C.text, marginBottom:8 }}>{item.op}</div>
              <pre style={{ fontFamily:'var(--font-mono)', fontSize:11, color:item.color, background:C.bg3, borderRadius:6, padding:'8px 10px', overflowX:'auto', whiteSpace:'pre-wrap', margin:0 }}>{item.cmd}</pre>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Page() {
  const [tab, setTab] = useState<Tab>('generator');

  const TABS: { id: Tab; label: string }[] = [
    { id:'generator',  label:'Generator'  },
    { id:'visualizer', label:'Visualizer' },
    { id:'patterns',   label:'Patterns'   },
    { id:'canvas',     label:'Canvas'     },
    { id:'global',     label:'Global Deploy' },
  ];

  return (
    <div style={{ background:C.bg, minHeight:'100vh' }}>

      {/* ── Nav ── */}
      <nav style={{ position:'sticky', top:0, zIndex:100, background:'rgba(255,255,255,0.92)', backdropFilter:'blur(12px)', borderBottom:`1px solid ${C.line}`, padding:'0 clamp(16px,4vw,48px)', display:'flex', alignItems:'center', justifyContent:'space-between', height:60 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <AGmark size={28} />
          <span style={{ fontSize:17, fontWeight:700, color:C.text, letterSpacing:'-0.02em' }}>Hyper<span style={{ color:C.blue }}>Antigravity</span></span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
          {TOOLS.map(t => <span key={t.id} style={{ fontFamily:'var(--font-mono)', fontSize:9.5, color:t.color, background:t.soft, border:`1px solid ${t.color}35`, borderRadius:5, padding:'3px 8px' }}>{t.short}</span>)}
        </div>
      </nav>

      {/* ── Hero ── */}
      <section style={{ position:'relative', height:'clamp(340px,38vh,440px)', overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center', background:'#FFFFFF' }}>
        <HeroCanvas />
        <div style={{ position:'relative', zIndex:10, textAlign:'center', padding:'0 24px', maxWidth:760 }}>
          <div style={{ display:'flex', justifyContent:'center', marginBottom:20 }}>
            <AGmark size={52} />
          </div>
          <h1 style={{ margin:'0 0 16px', fontSize:'clamp(36px,5.5vw,64px)', fontWeight:700, color:C.text, letterSpacing:'-0.03em', lineHeight:1.08 }}>
            Hyper<span style={{ color:C.blue }}>Antigravity</span>
          </h1>
          <p style={{ margin:'0 auto', fontSize:'clamp(15px,1.8vw,18px)', color:C.text3, lineHeight:1.65, maxWidth:520 }}>
            Generate, visualize, and globally deploy infrastructure-as-code across Terraform, CDK, Pulumi, and Kubernetes — including one-click GCP global deployment
          </p>
          <div style={{ display:'flex', gap:10, justifyContent:'center', marginTop:24, flexWrap:'wrap' }}>
            <button onClick={() => setTab('global')}
              style={{ padding:'11px 24px', borderRadius:24, background:C.blue, border:'none', color:'#fff', fontSize:14, fontWeight:600, cursor:'pointer' }}>
              Deploy globally →
            </button>
            <button onClick={() => setTab('generator')}
              style={{ padding:'11px 24px', borderRadius:24, background:'none', border:`1.5px solid ${C.line}`, color:C.text2, fontSize:14, fontWeight:500, cursor:'pointer' }}>
              Generate IaC
            </button>
          </div>
        </div>
      </section>

      {/* ── Tabs ── */}
      <div style={{ maxWidth:1200, margin:'0 auto', padding:'0 clamp(16px,4vw,48px)' }}>
        <div style={{ borderBottom:`1px solid ${C.line}`, display:'flex', gap:0, overflowX:'auto' }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding:'14px 22px', background:'none', border:'none', borderBottom:`2px solid ${tab===t.id?C.blue:'transparent'}`, color:tab===t.id?C.blue:C.text3, fontFamily:'var(--font-inter)', fontSize:13.5, fontWeight:tab===t.id?600:400, cursor:'pointer', whiteSpace:'nowrap', marginBottom:-1, transition:'all 0.15s',
                ...(t.id==='global' ? { color:tab===t.id?C.blue:'#1A73E8', fontWeight:tab===t.id?700:500 } : {}) }}>
              {t.id==='global' ? '🌐 ' : ''}{t.label}
            </button>
          ))}
        </div>

        <div style={{ padding:'36px 0 80px' }}>
          {tab==='generator'  && <GeneratorTab />}
          {tab==='visualizer' && <VisualizerTab />}
          {tab==='patterns'   && <PatternsTab />}
          {tab==='canvas'     && <CanvasTab />}
          {tab==='global'     && <GlobalTab />}
        </div>
      </div>

      {/* ── Footer ── */}
      <div style={{ borderTop:`1px solid ${C.line}`, padding:'20px clamp(16px,4vw,48px)', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <AGmark size={18} />
          <span style={{ fontSize:14, fontWeight:600, color:C.text }}>HyperAntigravity</span>
          <span style={{ fontSize:12, color:C.text4 }}>IaC Lab</span>
        </div>
        <div style={{ display:'flex', gap:16 }}>
          <a href="https://antigravity.google" target="_blank" rel="noopener" style={{ fontFamily:'var(--font-mono)', fontSize:10, color:C.text4, letterSpacing:'0.06em' }}>antigravity.google ↗</a>
          <span style={{ fontFamily:'var(--font-mono)', fontSize:10, color:C.text4, letterSpacing:'0.08em' }}>JOHN3913</span>
        </div>
      </div>
    </div>
  );
}
