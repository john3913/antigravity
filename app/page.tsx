'use client';
import { useEffect, useRef, useState, useCallback } from 'react';

// ── Palette ─────────────────────────────────────────────────────────────────
const C = {
  bg:      '#080B14',
  bg2:     '#0D1220',
  bg3:     '#131826',
  bg4:     '#1A2035',
  line:    'rgba(0,207,255,0.1)',
  lineStrg:'rgba(0,207,255,0.2)',
  text:    '#E8F4FF',
  text2:   '#B0C8E0',
  text3:   '#6A8BAA',
  text4:   '#3A5570',
  cyan:    '#00CFFF',
  cyanSoft:'rgba(0,207,255,0.12)',
  cyanMid: 'rgba(0,207,255,0.22)',
  violet:  '#7B2FFF',
  violetSoft:'rgba(123,47,255,0.15)',
  green:   '#00FF87',
  greenSoft:'rgba(0,255,135,0.12)',
  amber:   '#FFB800',
  amberSoft:'rgba(255,184,0,0.12)',
  rose:    '#FF3B6E',
  roseSoft:'rgba(255,59,110,0.12)',
};

// ── Tool config ──────────────────────────────────────────────────────────────
const TOOLS = [
  { id: 'terraform',  label: 'Terraform',  short: 'TF',  color: '#7B52F3', soft: 'rgba(123,82,243,0.15)', ext: '.tf'   },
  { id: 'cdk',        label: 'AWS CDK',    short: 'CDK', color: '#FF9900', soft: 'rgba(255,153,0,0.15)',   ext: '.ts'   },
  { id: 'pulumi',     label: 'Pulumi',     short: 'PL',  color: '#F7BF2A', soft: 'rgba(247,191,42,0.15)', ext: '.ts'   },
  { id: 'kubernetes', label: 'Kubernetes', short: 'K8s', color: '#326CE5', soft: 'rgba(50,108,229,0.15)', ext: '.yaml' },
] as const;
type ToolId = typeof TOOLS[number]['id'];

// ── IaC Generator examples ───────────────────────────────────────────────────
const GENERATOR_EXAMPLES: Record<ToolId, { prompt: string; code: string; nodes: { id: string; label: string; type: string }[]; edges: [string,string][] }[]> = {
  terraform: [
    {
      prompt: 'VPC with public and private subnets across 2 AZs',
      code: `resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true
  tags = { Name = "antigravity-vpc" }
}

resource "aws_subnet" "public" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet("10.0.0.0/16", 8, count.index)
  availability_zone = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true
  tags = { Name = "public-\${count.index + 1}", Tier = "public" }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet("10.0.0.0/16", 8, count.index + 10)
  availability_zone = data.aws_availability_zones.available.names[count.index]
  tags = { Name = "private-\${count.index + 1}", Tier = "private" }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "antigravity-igw" }
}

resource "aws_nat_gateway" "nat" {
  count         = 2
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id
  tags = { Name = "nat-\${count.index + 1}" }
}`,
      nodes: [
        { id: 'vpc',    label: 'VPC',             type: 'network'  },
        { id: 'pub1',   label: 'Public Subnet 1', type: 'subnet'   },
        { id: 'pub2',   label: 'Public Subnet 2', type: 'subnet'   },
        { id: 'priv1',  label: 'Private Subnet 1',type: 'subnet'   },
        { id: 'priv2',  label: 'Private Subnet 2',type: 'subnet'   },
        { id: 'igw',    label: 'Internet GW',     type: 'gateway'  },
        { id: 'nat1',   label: 'NAT GW 1',        type: 'gateway'  },
        { id: 'nat2',   label: 'NAT GW 2',        type: 'gateway'  },
      ],
      edges: [['igw','vpc'],['vpc','pub1'],['vpc','pub2'],['vpc','priv1'],['vpc','priv2'],['pub1','nat1'],['pub2','nat2'],['nat1','priv1'],['nat2','priv2']],
    },
    {
      prompt: 'Lambda function with API Gateway and DynamoDB table',
      code: `resource "aws_dynamodb_table" "items" {
  name           = "antigravity-items"
  billing_mode   = "PAY_PER_REQUEST"
  hash_key       = "id"
  attribute { name = "id" type = "S" }
  ttl { attribute_name = "expires_at" enabled = true }
}

resource "aws_lambda_function" "api" {
  filename      = "function.zip"
  function_name = "antigravity-api"
  role          = aws_iam_role.lambda.arn
  handler       = "index.handler"
  runtime       = "nodejs20.x"
  environment {
    variables = { TABLE_NAME = aws_dynamodb_table.items.name }
  }
}

resource "aws_apigatewayv2_api" "http" {
  name          = "antigravity-api"
  protocol_type = "HTTP"
  cors_configuration {
    allow_origins = ["*"]
    allow_methods = ["GET","POST","PUT","DELETE"]
  }
}

resource "aws_apigatewayv2_integration" "lambda" {
  api_id             = aws_apigatewayv2_api.http.id
  integration_type   = "AWS_PROXY"
  integration_uri    = aws_lambda_function.api.invoke_arn
}`,
      nodes: [
        { id: 'apigw',  label: 'API Gateway',  type: 'gateway'  },
        { id: 'lambda', label: 'Lambda',        type: 'compute'  },
        { id: 'dynamo', label: 'DynamoDB',      type: 'database' },
        { id: 'iam',    label: 'IAM Role',      type: 'security' },
      ],
      edges: [['apigw','lambda'],['lambda','dynamo'],['iam','lambda']],
    },
  ],
  cdk: [
    {
      prompt: 'ECS Fargate service with ALB and Aurora Serverless',
      code: `import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecsPatterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as rds from 'aws-cdk-lib/aws-rds';

export class AntigravityStack extends cdk.Stack {
  constructor(scope: cdk.App, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const vpc = new ec2.Vpc(this, 'Vpc', { maxAzs: 2 });

    const cluster = new ecs.Cluster(this, 'Cluster', { vpc });

    const db = new rds.ServerlessCluster(this, 'Database', {
      engine: rds.DatabaseClusterEngine.auroraPostgres({
        version: rds.AuroraPostgresEngineVersion.VER_15_2,
      }),
      vpc,
      scaling: { autoPause: cdk.Duration.minutes(10), minCapacity: 2, maxCapacity: 8 },
    });

    const service = new ecsPatterns.ApplicationLoadBalancedFargateService(this, 'Service', {
      cluster,
      cpu: 512,
      memoryLimitMiB: 1024,
      desiredCount: 2,
      taskImageOptions: {
        image: ecs.ContainerImage.fromRegistry('amazon/amazon-ecs-sample'),
        environment: { DB_HOST: db.clusterEndpoint.hostname },
      },
    });

    service.targetGroup.configureHealthCheck({ path: '/health' });
    db.connections.allowDefaultPortFrom(service.service);
  }
}`,
      nodes: [
        { id: 'vpc',     label: 'VPC',          type: 'network'   },
        { id: 'cluster', label: 'ECS Cluster',  type: 'compute'   },
        { id: 'fargate', label: 'Fargate Svc',  type: 'compute'   },
        { id: 'alb',     label: 'App LB',       type: 'network'   },
        { id: 'aurora',  label: 'Aurora PG',    type: 'database'  },
      ],
      edges: [['alb','fargate'],['cluster','fargate'],['vpc','cluster'],['fargate','aurora']],
    },
  ],
  pulumi: [
    {
      prompt: 'S3 static site with CloudFront CDN and Route53',
      code: `import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

const bucket = new aws.s3.Bucket("site", {
  website: { indexDocument: "index.html", errorDocument: "404.html" },
});

const bucketPolicy = new aws.s3.BucketPolicy("sitePolicy", {
  bucket: bucket.id,
  policy: pulumi.all([bucket.id]).apply(([id]) => JSON.stringify({
    Version: "2012-10-17",
    Statement: [{ Effect: "Allow", Principal: "*", Action: ["s3:GetObject"], Resource: [\`arn:aws:s3:::\${id}/*\`] }],
  })),
});

const cdn = new aws.cloudfront.Distribution("cdn", {
  origins: [{ domainName: bucket.websiteEndpoint, originId: "s3Origin" }],
  enabled: true,
  defaultCacheBehavior: {
    targetOriginId: "s3Origin",
    viewerProtocolPolicy: "redirect-to-https",
    allowedMethods: ["GET", "HEAD"],
    cachedMethods: ["GET", "HEAD"],
    forwardedValues: { queryString: false, cookies: { forward: "none" } },
    compress: true,
    minTtl: 0, defaultTtl: 86400, maxTtl: 31536000,
  },
  restrictions: { geoRestriction: { restrictionType: "none" } },
  viewerCertificate: { cloudfrontDefaultCertificate: true },
});

export const url = pulumi.interpolate\`https://\${cdn.domainName}\`;`,
      nodes: [
        { id: 's3',    label: 'S3 Bucket',   type: 'storage'  },
        { id: 'cf',    label: 'CloudFront',  type: 'network'  },
        { id: 'r53',   label: 'Route 53',    type: 'dns'      },
        { id: 'acm',   label: 'ACM Cert',    type: 'security' },
      ],
      edges: [['r53','cf'],['cf','s3'],['acm','cf']],
    },
  ],
  kubernetes: [
    {
      prompt: 'Deployment with HPA, ConfigMap, and Ingress',
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: antigravity-api
  labels: { app: antigravity, tier: api }
spec:
  replicas: 3
  selector:
    matchLabels: { app: antigravity }
  template:
    metadata:
      labels: { app: antigravity }
    spec:
      containers:
        - name: api
          image: ghcr.io/john3913/antigravity:latest
          ports: [{ containerPort: 8080 }]
          envFrom: [{ configMapRef: { name: antigravity-config } }]
          resources:
            requests: { cpu: "100m", memory: "128Mi" }
            limits:   { cpu: "500m", memory: "512Mi" }
          readinessProbe:
            httpGet: { path: /health, port: 8080 }
            initialDelaySeconds: 5
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: antigravity-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: antigravity-api
  minReplicas: 2
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 65 } }
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: antigravity-ingress
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:
  rules:
    - host: api.antigravity.dev
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service: { name: antigravity-svc, port: { number: 80 } }`,
      nodes: [
        { id: 'ingress', label: 'Ingress',    type: 'network'  },
        { id: 'svc',     label: 'Service',    type: 'network'  },
        { id: 'deploy',  label: 'Deployment', type: 'compute'  },
        { id: 'hpa',     label: 'HPA',        type: 'scaling'  },
        { id: 'cm',      label: 'ConfigMap',  type: 'config'   },
      ],
      edges: [['ingress','svc'],['svc','deploy'],['hpa','deploy'],['cm','deploy']],
    },
  ],
};

// ── Pattern library ──────────────────────────────────────────────────────────
const PATTERNS = [
  { id: 'p01', tool: 'terraform', category: 'Networking', title: 'Multi-AZ VPC',         desc: 'VPC + public/private subnets across 2 AZs with NAT gateways and IGW',              tags: ['vpc','networking','ha'], icon: '⬡' },
  { id: 'p02', tool: 'terraform', category: 'Compute',    title: 'Lambda + API GW',       desc: 'HTTP API Gateway V2 integrated with Lambda, with IAM role and DynamoDB table',     tags: ['lambda','serverless','api'], icon: '⚡' },
  { id: 'p03', tool: 'terraform', category: 'Database',   title: 'RDS Multi-AZ',          desc: 'PostgreSQL RDS instance in Multi-AZ with parameter group and subnet group',        tags: ['rds','postgres','database'], icon: '⬡' },
  { id: 'p04', tool: 'terraform', category: 'Security',   title: 'KMS CMK + Rotation',    desc: 'Customer-managed KMS key with automatic rotation and cross-account access policy',  tags: ['kms','security','encryption'], icon: '🔑' },
  { id: 'p05', tool: 'cdk',       category: 'Compute',    title: 'ECS Fargate + ALB',     desc: 'Fargate service behind Application Load Balancer with auto-scaling and health checks', tags: ['ecs','fargate','alb'], icon: '⬡' },
  { id: 'p06', tool: 'cdk',       category: 'CI/CD',      title: 'CodePipeline Stack',    desc: 'Source → Build → Deploy pipeline with CodeCommit, CodeBuild, and ECS deploy action', tags: ['cicd','pipeline','cdk'], icon: '→' },
  { id: 'p07', tool: 'cdk',       category: 'Serverless', title: 'EventBridge + Lambda',  desc: 'Event-driven pattern with custom EventBus, Lambda consumer, and DLQ',              tags: ['events','lambda','serverless'], icon: '⚡' },
  { id: 'p08', tool: 'cdk',       category: 'Database',   title: 'Aurora Serverless v2',  desc: 'Aurora PostgreSQL serverless cluster with Secrets Manager rotation and VPC',        tags: ['aurora','postgres','serverless'], icon: '⬡' },
  { id: 'p09', tool: 'pulumi',    category: 'Networking', title: 'CloudFront + S3 CDN',   desc: 'S3 static website with CloudFront distribution, HTTPS, and cache policies',        tags: ['s3','cloudfront','cdn'], icon: '⬡' },
  { id: 'p10', tool: 'pulumi',    category: 'Compute',    title: 'GKE Autopilot Cluster', desc: 'Google Kubernetes Engine autopilot cluster with Workload Identity and VPC',        tags: ['gke','kubernetes','gcp'], icon: '⬡' },
  { id: 'p11', tool: 'pulumi',    category: 'Database',   title: 'Cloud SQL HA',          desc: 'Cloud SQL PostgreSQL with high-availability, read replicas, and private IP',       tags: ['cloudsql','postgres','gcp'], icon: '⬡' },
  { id: 'p12', tool: 'kubernetes',category: 'Workloads',  title: 'Deployment + HPA',      desc: 'Kubernetes Deployment with Horizontal Pod Autoscaler, readiness probes, and resource limits', tags: ['deployment','hpa','scaling'], icon: '⬡' },
  { id: 'p13', tool: 'kubernetes',category: 'Networking', title: 'Ingress + TLS',         desc: 'NGINX Ingress controller with cert-manager TLS, rate limiting, and CORS headers',  tags: ['ingress','tls','nginx'], icon: '⬡' },
  { id: 'p14', tool: 'kubernetes',category: 'Storage',    title: 'StatefulSet + PVC',     desc: 'StatefulSet with persistent volume claims, pod disruption budget, and init containers', tags: ['statefulset','storage','database'], icon: '⬡' },
  { id: 'p15', tool: 'terraform', category: 'Observability','title': 'CloudWatch Dashboard','desc': 'CloudWatch dashboard with alarms, log groups, log metric filters, and SNS notifications', tags: ['cloudwatch','monitoring','alarms'], icon: '⬡' },
  { id: 'p16', tool: 'cdk',       category: 'Observability','title': 'OpenTelemetry Stack','desc': 'ADOT collector sidecar + X-Ray + CloudWatch Container Insights for ECS services', tags: ['otel','xray','observability'], icon: '⬡' },
];

// ── Canvas resource types ─────────────────────────────────────────────────────
const RESOURCE_TYPES = [
  { id: 'compute',  label: 'Compute',   icon: '□', color: C.cyan,   desc: 'Lambda / EC2 / ECS / Fargate' },
  { id: 'network',  label: 'Network',   icon: '◇', color: C.violet, desc: 'VPC / Subnet / ALB / IGW' },
  { id: 'database', label: 'Database',  icon: '○', color: C.green,  desc: 'RDS / DynamoDB / Aurora' },
  { id: 'storage',  label: 'Storage',   icon: '▷', color: C.amber,  desc: 'S3 / EFS / EBS' },
  { id: 'security', label: 'Security',  icon: '◈', color: C.rose,   desc: 'IAM / KMS / Secrets Manager' },
  { id: 'gateway',  label: 'Gateway',   icon: '⬡', color: '#00FFB2',desc: 'API GW / CloudFront / NAT' },
];

type ResourceType = typeof RESOURCE_TYPES[number]['id'];
type CanvasNode = { id: string; type: ResourceType; label: string; x: number; y: number };
type CanvasEdge = { from: string; to: string };

// ── Antigravity hero canvas ──────────────────────────────────────────────────
function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);

    type Particle = { x: number; y: number; vx: number; vy: number; r: number; hue: number; alpha: number };
    type Spark = { edge: [number, number]; t: number; speed: number; trail: { x: number; y: number }[] };

    const N = 64;
    let particles: Particle[] = [];
    let sparks: Spark[] = [];
    const HUES = [195, 260, 160, 215];

    const init = () => {
      const W = canvas.width, H = canvas.height;
      particles = Array.from({ length: N }, (_, i) => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
        r: 1.2 + Math.random() * 1.5, hue: HUES[i % HUES.length], alpha: 0.3 + Math.random() * 0.4,
      }));
      sparks = Array.from({ length: 32 }, () => {
        const a = Math.floor(Math.random() * N);
        let b = Math.floor(Math.random() * N); while (b === a) b = Math.floor(Math.random() * N);
        return { edge: [a, b] as [number, number], t: Math.random(), speed: 0.0015 + Math.random() * 0.002, trail: [] };
      });
    };
    init();

    const DIST = 140;
    const draw = () => {
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x, dy = particles[i].y - particles[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < DIST) {
            const a = (1 - d / DIST) * 0.15;
            ctx.beginPath();
            ctx.strokeStyle = `rgba(0,207,255,${a})`;
            ctx.lineWidth = 0.6;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      particles.forEach(p => {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue},100%,70%,${p.alpha})`; ctx.fill();
      });

      sparks.forEach(sp => {
        const pa = particles[sp.edge[0]], pb = particles[sp.edge[1]];
        const sx = pa.x + (pb.x - pa.x) * sp.t, sy = pa.y + (pb.y - pa.y) * sp.t;
        sp.trail.unshift({ x: sx, y: sy });
        if (sp.trail.length > 12) sp.trail.length = 12;
        sp.trail.forEach((pt, i) => {
          const a = ((12 - i) / 12) * 0.65;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, (12 - i) / 12 * 2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(0,215,255,${a})`; ctx.fill();
        });
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 4);
        g.addColorStop(0, 'rgba(120,255,255,0.95)'); g.addColorStop(1, 'rgba(0,150,255,0)');
        ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();

        sp.t += sp.speed;
        if (sp.t >= 1) {
          sp.t = 0; sp.trail = [];
          const a = Math.floor(Math.random() * N); let b = Math.floor(Math.random() * N);
          while (b === a) b = Math.floor(Math.random() * N); sp.edge = [a, b];
        }
      });

      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
      });

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}

// ── Code block ───────────────────────────────────────────────────────────────
function CodeBlock({ code, ext }: { code: string; ext: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ position: 'relative', borderRadius: 10, background: '#060910', border: `1px solid ${C.line}`, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 14px', background: C.bg3, borderBottom: `1px solid ${C.line}` }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: C.text3, letterSpacing: '0.08em' }}>{ext}</span>
        <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
          style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: copied ? C.green : C.text3, background: 'none', border: 'none', cursor: 'pointer', letterSpacing: '0.06em', transition: 'color 0.2s' }}>
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>
      <pre style={{ margin: 0, padding: '16px 18px', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.75, color: C.text2, overflowX: 'auto', maxHeight: 420 }}>{code}</pre>
    </div>
  );
}

// ── Resource graph visualizer ─────────────────────────────────────────────────
function GraphView({ nodes, edges }: { nodes: { id: string; label: string; type: string }[]; edges: [string,string][] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas || nodes.length === 0) return;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width = canvas.offsetWidth;
    const H = canvas.height = canvas.offsetHeight;

    const nodeTypeColor: Record<string, string> = {
      network: C.violet, compute: C.cyan, database: C.green,
      storage: C.amber, security: C.rose, gateway: '#00FFB2',
      dns: C.violet, config: C.text3, scaling: C.amber, subnet: C.violet,
    };

    const N = nodes.length;
    const cx = W / 2, cy = H / 2;
    const radius = Math.min(W, H) * 0.32;
    const positions: Record<string, { x: number; y: number }> = {};

    if (N === 1) {
      positions[nodes[0].id] = { x: cx, y: cy };
    } else {
      nodes.forEach((n, i) => {
        const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
        positions[n.id] = { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
      });
    }

    ctx.clearRect(0, 0, W, H);

    edges.forEach(([a, b]) => {
      const pa = positions[a], pb = positions[b];
      if (!pa || !pb) return;
      const grad = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
      grad.addColorStop(0, 'rgba(0,207,255,0.35)'); grad.addColorStop(1, 'rgba(123,47,255,0.35)');
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
      ctx.strokeStyle = grad; ctx.lineWidth = 1.5; ctx.stroke();
      // arrowhead
      const angle = Math.atan2(pb.y - pa.y, pb.x - pa.x);
      const ar = 24;
      ctx.beginPath();
      ctx.moveTo(pb.x - ar * Math.cos(angle - 0.35), pb.y - ar * Math.sin(angle - 0.35));
      ctx.lineTo(pb.x - ar * Math.cos(angle), pb.y - ar * Math.sin(angle));
      ctx.lineTo(pb.x - ar * Math.cos(angle + 0.35), pb.y - ar * Math.sin(angle + 0.35));
      ctx.strokeStyle = 'rgba(0,207,255,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    });

    nodes.forEach(n => {
      const p = positions[n.id]; if (!p) return;
      const col = nodeTypeColor[n.type] || C.text3;
      // glow
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26);
      g.addColorStop(0, `${col}30`); g.addColorStop(1, 'transparent');
      ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      // node circle
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fillStyle = C.bg3; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      // label
      ctx.fillStyle = C.text; ctx.font = `500 10px var(--font-space-grotesk), system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.label, p.x, p.y + 34);
      // type dot
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    });
  }, [nodes, edges]);

  return (
    <canvas ref={canvasRef} style={{ width: '100%', height: 260, borderRadius: 10, background: '#060910', border: `1px solid ${C.line}`, display: 'block' }} />
  );
}

// ── Visualizer text parser ────────────────────────────────────────────────────
function parseIaC(code: string): { nodes: { id: string; label: string; type: string }[]; edges: [string,string][] } {
  const nodes: { id: string; label: string; type: string }[] = [];
  const edges: [string, string][] = [];
  const seen = new Set<string>();

  const add = (id: string, label: string, type: string) => {
    if (!seen.has(id)) { seen.add(id); nodes.push({ id, label, type }); }
  };

  const lines = code.split('\n');
  lines.forEach(line => {
    const trimmed = line.trim();
    // Terraform resource "type" "name"
    const tfMatch = trimmed.match(/^resource\s+"([^"]+)"\s+"([^"]+)"/);
    if (tfMatch) {
      const [, resType, name] = tfMatch;
      const typeMap: Record<string,string> = { aws_vpc:'network', aws_subnet:'network', aws_lambda_function:'compute', aws_dynamodb_table:'database', aws_rds_instance:'database', aws_s3_bucket:'storage', aws_iam_role:'security', aws_kms_key:'security', aws_apigatewayv2_api:'gateway', aws_internet_gateway:'gateway', aws_nat_gateway:'gateway', aws_alb:'network', aws_cloudfront_distribution:'network' };
      const t = Object.entries(typeMap).find(([k]) => resType.startsWith(k.split('_').slice(0,2).join('_')))?.[1] || 'compute';
      add(name, resType.replace(/^aws_/, '').replace(/_/g, ' '), t);
    }
    // CDK new Construct
    const cdkMatch = trimmed.match(/new\s+(?:\w+\.)?(\w+)\s*\(/);
    if (cdkMatch) {
      const [,name] = cdkMatch;
      const ignore = ['Stack','App','Duration','SecretValue','Vpc','Cluster'];
      if (!ignore.includes(name)) {
        const typeMap: Record<string,string> = { Vpc:'network', Cluster:'compute', FargateService:'compute', ApplicationLoadBalancedFargateService:'compute', ServerlessCluster:'database', DatabaseInstance:'database', Bucket:'storage', Function:'compute', Queue:'compute', Topic:'compute', RestApi:'gateway', Distribution:'network' };
        add(name.toLowerCase(), name, typeMap[name] || 'compute');
      }
    }
    // K8s kind:
    const k8sMatch = trimmed.match(/^kind:\s*(\w+)/);
    if (k8sMatch) {
      const [, kind] = k8sMatch;
      const typeMap: Record<string,string> = { Deployment:'compute', Service:'network', Ingress:'network', ConfigMap:'config', HorizontalPodAutoscaler:'scaling', StatefulSet:'database', PersistentVolumeClaim:'storage' };
      add(kind.toLowerCase(), kind, typeMap[kind] || 'compute');
    }
    // Pulumi new aws.*
    const pulumiMatch = trimmed.match(/new\s+aws\.([a-zA-Z]+)\.([A-Za-z]+)\s*\(/);
    if (pulumiMatch) {
      const [, , name] = pulumiMatch;
      const typeMap: Record<string,string> = { Bucket:'storage', Distribution:'network', Function:'compute', Table:'database', Cluster:'compute' };
      add(name.toLowerCase(), name, typeMap[name] || 'compute');
    }
  });

  // connect sequentially for parsed results
  for (let i = 0; i < nodes.length - 1; i++) edges.push([nodes[i].id, nodes[i+1].id]);
  return { nodes, edges };
}

// ── Tab definitions ──────────────────────────────────────────────────────────
type Tab = 'generator' | 'visualizer' | 'patterns' | 'canvas';

// ── Generator tab ─────────────────────────────────────────────────────────────
function GeneratorTab() {
  const [tool, setTool] = useState<ToolId>('terraform');
  const [exampleIdx, setExampleIdx] = useState(0);
  const [customPrompt, setCustomPrompt] = useState('');

  const examples = GENERATOR_EXAMPLES[tool];
  const current = examples[exampleIdx] ?? examples[0];
  const toolConfig = TOOLS.find(t => t.id === tool)!;

  const handleToolChange = (t: ToolId) => { setTool(t); setExampleIdx(0); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Tool selector */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {TOOLS.map(t => (
          <button key={t.id} onClick={() => handleToolChange(t.id)}
            style={{ padding: '8px 18px', borderRadius: 8, border: `1px solid ${tool === t.id ? t.color : C.line}`, background: tool === t.id ? `${t.color}20` : C.bg3, color: tool === t.id ? t.color : C.text3, fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 500, letterSpacing: '0.06em', cursor: 'pointer', transition: 'all 0.15s' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Prompt input */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3 }}>Infrastructure description</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={customPrompt} onChange={e => setCustomPrompt(e.target.value)}
            placeholder="e.g. ECS service with ALB and RDS..."
            style={{ flex: 1, padding: '10px 14px', background: C.bg3, border: `1px solid ${C.line}`, borderRadius: 8, color: C.text, fontFamily: 'var(--font-space-grotesk)', fontSize: 13.5, outline: 'none' }} />
          <button style={{ padding: '10px 20px', borderRadius: 8, background: `linear-gradient(135deg, ${toolConfig.color}, ${C.violet})`, border: 'none', color: '#fff', fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 500, letterSpacing: '0.06em', cursor: 'pointer' }}>
            Generate
          </button>
        </div>
      </div>

      {/* Example selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3 }}>Quick examples</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {examples.map((ex, i) => (
            <button key={i} onClick={() => setExampleIdx(i)}
              style={{ padding: '7px 14px', borderRadius: 7, border: `1px solid ${exampleIdx === i ? toolConfig.color : C.line}`, background: exampleIdx === i ? `${toolConfig.color}18` : C.bg3, color: exampleIdx === i ? toolConfig.color : C.text3, fontFamily: 'var(--font-space-grotesk)', fontSize: 12, cursor: 'pointer', transition: 'all 0.12s' }}>
              {ex.prompt.length > 40 ? ex.prompt.slice(0, 40) + '…' : ex.prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Active prompt */}
      <div style={{ padding: '12px 16px', borderRadius: 8, background: C.bg3, border: `1px solid ${C.line}`, fontFamily: 'var(--font-space-grotesk)', fontSize: 13.5, color: C.text2 }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: toolConfig.color, letterSpacing: '0.08em', marginRight: 10, textTransform: 'uppercase' }}>Prompt</span>
        {current.prompt}
      </div>

      {/* Graph + code */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3 }}>Resource graph</div>
          <GraphView nodes={current.nodes} edges={current.edges} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3 }}>Generated code</div>
          <CodeBlock code={current.code} ext={toolConfig.ext} />
        </div>
      </div>
    </div>
  );
}

// ── Visualizer tab ────────────────────────────────────────────────────────────
function VisualizerTab() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<{ nodes: { id: string; label: string; type: string }[]; edges: [string,string][] } | null>(null);

  const parse = () => setResult(parseIaC(input));

  const EXAMPLE_SNIPPET = `resource "aws_vpc" "main" {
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <label style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3 }}>Paste IaC code</label>
            <button onClick={() => setInput(EXAMPLE_SNIPPET)}
              style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: C.cyan, background: 'none', border: `1px solid ${C.cyanMid}`, borderRadius: 5, padding: '3px 9px', cursor: 'pointer', letterSpacing: '0.06em' }}>
              Load example
            </button>
          </div>
          <textarea value={input} onChange={e => setInput(e.target.value)}
            placeholder="Paste Terraform, CDK, Pulumi, or Kubernetes code here..."
            style={{ height: 320, padding: '12px 14px', background: '#060910', border: `1px solid ${C.line}`, borderRadius: 10, color: C.text2, fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.7, outline: 'none', resize: 'vertical' }} />
          <button onClick={parse}
            style={{ padding: '10px 0', borderRadius: 8, background: `linear-gradient(135deg, ${C.cyan}, ${C.violet})`, border: 'none', color: '#fff', fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 500, letterSpacing: '0.08em', cursor: 'pointer' }}>
            VISUALIZE →
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3 }}>Resource graph</div>
          {result ? (
            <>
              <GraphView nodes={result.nodes} edges={result.edges} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {result.nodes.map(n => {
                  const rt = RESOURCE_TYPES.find(r => r.id === n.type);
                  return (
                    <span key={n.id} style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: rt?.color ?? C.text3, background: `${rt?.color ?? C.text3}15`, border: `1px solid ${rt?.color ?? C.text3}35`, borderRadius: 5, padding: '3px 9px' }}>
                      {n.label}
                    </span>
                  );
                })}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: C.text3 }}>
                {result.nodes.length} resources · {result.edges.length} connections detected
              </div>
            </>
          ) : (
            <div style={{ height: 260, borderRadius: 10, background: '#060910', border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.text4, fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em' }}>
              Paste code and click Visualize →
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Patterns tab ──────────────────────────────────────────────────────────────
function PatternsTab() {
  const [toolFilter, setToolFilter] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const filtered = PATTERNS.filter(p => {
    const matchTool = !toolFilter || p.tool === toolFilter;
    const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.desc.toLowerCase().includes(search.toLowerCase()) || p.tags.some(t => t.includes(search.toLowerCase()));
    return matchTool && matchSearch;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search patterns..."
          style={{ flex: 1, minWidth: 180, padding: '8px 14px', background: C.bg3, border: `1px solid ${C.line}`, borderRadius: 8, color: C.text, fontFamily: 'var(--font-space-grotesk)', fontSize: 13, outline: 'none' }} />
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => setToolFilter(null)} style={{ padding: '7px 14px', borderRadius: 7, border: `1px solid ${!toolFilter ? C.cyan : C.line}`, background: !toolFilter ? C.cyanSoft : C.bg3, color: !toolFilter ? C.cyan : C.text3, fontFamily: 'var(--font-mono)', fontSize: 10, cursor: 'pointer', letterSpacing: '0.06em' }}>All</button>
          {TOOLS.map(t => (
            <button key={t.id} onClick={() => setToolFilter(toolFilter === t.id ? null : t.id)}
              style={{ padding: '7px 14px', borderRadius: 7, border: `1px solid ${toolFilter === t.id ? t.color : C.line}`, background: toolFilter === t.id ? `${t.color}18` : C.bg3, color: toolFilter === t.id ? t.color : C.text3, fontFamily: 'var(--font-mono)', fontSize: 10, cursor: 'pointer', letterSpacing: '0.06em', transition: 'all 0.12s' }}>
              {t.short}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 12 }}>
        {filtered.map(p => {
          const toolCfg = TOOLS.find(t => t.id === p.tool)!;
          return (
            <div key={p.id}
              style={{ padding: '20px', borderRadius: 12, background: C.bg3, border: `1px solid ${C.line}`, display: 'flex', flexDirection: 'column', gap: 12, cursor: 'default', transition: 'border-color 0.15s, transform 0.15s, box-shadow 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = `${toolCfg.color}50`; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 8px 24px rgba(0,0,0,0.4)`; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = C.line; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, fontWeight: 500, color: toolCfg.color, background: toolCfg.soft, border: `1px solid ${toolCfg.color}40`, borderRadius: 4, padding: '2px 7px', alignSelf: 'flex-start', letterSpacing: '0.06em' }}>{toolCfg.label}</span>
                  <div style={{ fontSize: 14.5, fontWeight: 500, color: C.text, fontFamily: 'var(--font-syne)', marginTop: 4 }}>{p.title}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: C.text4, letterSpacing: '0.06em' }}>{p.category}</div>
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: C.text3, lineHeight: 1.65 }}>{p.desc}</div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {p.tags.map(tag => (
                  <span key={tag} style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: C.text4, background: C.bg4, border: `1px solid ${C.line}`, borderRadius: 4, padding: '2px 7px' }}>{tag}</span>
                ))}
              </div>
              <button style={{ padding: '7px 0', borderRadius: 7, background: 'none', border: `1px solid ${toolCfg.color}50`, color: toolCfg.color, fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.08em', cursor: 'pointer', transition: 'background 0.12s' }}
                onMouseEnter={e => e.currentTarget.style.background = toolCfg.soft}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                USE PATTERN →
              </button>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ padding: '60px 0', textAlign: 'center', color: C.text4, fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.08em' }}>
          No patterns match &quot;{search}&quot;
        </div>
      )}
    </div>
  );
}

// ── Canvas tab ────────────────────────────────────────────────────────────────
let nodeIdCounter = 1;
function mkId() { return `node${nodeIdCounter++}`; }

function CanvasTab() {
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [edges, setEdges] = useState<CanvasEdge[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [connecting, setConnecting] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const addNode = useCallback((type: ResourceType) => {
    const id = mkId();
    const rt = RESOURCE_TYPES.find(r => r.id === type)!;
    setNodes(ns => [...ns, { id, type, label: rt.label, x: 120 + Math.random() * 300, y: 80 + Math.random() * 200 }]);
  }, []);

  const onMouseDown = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (connecting) {
      if (connecting !== id) { setEdges(es => [...es, { from: connecting, to: id }]); }
      setConnecting(null); return;
    }
    setSelected(id);
    const node = nodes.find(n => n.id === id)!;
    setDragging(id); setOffset({ x: e.clientX - node.x, y: e.clientY - node.y });
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setNodes(ns => ns.map(n => n.id === dragging ? { ...n, x: e.clientX - offset.x, y: e.clientY - offset.y } : n));
  };

  const removeNode = (id: string) => {
    setNodes(ns => ns.filter(n => n.id !== id));
    setEdges(es => es.filter(e => e.from !== id && e.to !== id));
    if (selected === id) setSelected(null);
  };

  const clearCanvas = () => { setNodes([]); setEdges([]); setConnecting(null); setSelected(null); };

  const getPos = (id: string) => nodes.find(n => n.id === id);

  return (
    <div style={{ display: 'flex', gap: 14 }}>
      {/* sidebar */}
      <div style={{ width: 180, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text3, marginBottom: 4 }}>Add Resource</div>
        {RESOURCE_TYPES.map(rt => (
          <button key={rt.id} onClick={() => addNode(rt.id as ResourceType)}
            style={{ padding: '9px 12px', borderRadius: 8, background: C.bg3, border: `1px solid ${C.line}`, color: C.text2, fontFamily: 'var(--font-space-grotesk)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', transition: 'border-color 0.12s, background 0.12s', textAlign: 'left' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = rt.color; e.currentTarget.style.background = `${rt.color}15`; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = C.line; e.currentTarget.style.background = C.bg3; }}>
            <span style={{ color: rt.color, fontSize: 14, fontWeight: 600 }}>{rt.icon}</span>
            <div>
              <div style={{ fontWeight: 500 }}>{rt.label}</div>
              <div style={{ fontSize: 9.5, color: C.text4, marginTop: 1 }}>{rt.desc}</div>
            </div>
          </button>
        ))}
        <div style={{ height: 1, background: C.line, margin: '4px 0' }} />
        <button onClick={clearCanvas} style={{ padding: '8px', borderRadius: 7, background: 'none', border: `1px solid ${C.line}`, color: C.text3, fontFamily: 'var(--font-mono)', fontSize: 10, cursor: 'pointer', letterSpacing: '0.06em' }}>Clear canvas</button>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: C.text4, lineHeight: 1.6 }}>
          Drag nodes to arrange. Click &quot;Wire&quot; then click another node to connect.
        </div>
        {nodes.length > 0 && (
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.text3 }}>Nodes</div>
            {nodes.map(n => {
              const rt = RESOURCE_TYPES.find(r => r.id === n.type)!;
              return (
                <div key={n.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: rt.color, flexShrink: 0 }} />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: selected === n.id ? rt.color : C.text3, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* canvas */}
      <div ref={canvasRef} onMouseMove={onMouseMove} onMouseUp={() => setDragging(null)} onClick={() => setSelected(null)}
        style={{ flex: 1, height: 500, borderRadius: 12, background: '#060910', border: `1px solid ${C.line}`, position: 'relative', overflow: 'hidden', cursor: connecting ? 'crosshair' : 'default' }}>
        {/* grid */}
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          <defs>
            <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(0,207,255,0.04)" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          {/* edges */}
          {edges.map((edge, i) => {
            const a = getPos(edge.from), b = getPos(edge.to);
            if (!a || !b) return null;
            return (
              <g key={i}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="url(#edgeGrad)" strokeWidth="1.5" opacity="0.7" />
                <defs><linearGradient id="edgeGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={C.cyan} /><stop offset="100%" stopColor={C.violet} /></linearGradient></defs>
              </g>
            );
          })}
        </svg>

        {nodes.length === 0 && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 10, pointerEvents: 'none' }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: C.text4, letterSpacing: '0.08em' }}>Add resources from the left panel</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: C.text4, opacity: 0.6 }}>Drag to arrange · Wire to connect · Right-click to remove</div>
          </div>
        )}

        {nodes.map(node => {
          const rt = RESOURCE_TYPES.find(r => r.id === node.type)!;
          const isSel = selected === node.id;
          const isConn = connecting === node.id;
          return (
            <div key={node.id}
              onMouseDown={e => onMouseDown(e, node.id)}
              onContextMenu={e => { e.preventDefault(); removeNode(node.id); }}
              style={{ position: 'absolute', left: node.x - 40, top: node.y - 40, width: 80, height: 80, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, userSelect: 'none', cursor: dragging === node.id ? 'grabbing' : 'grab' }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: C.bg3, border: `2px solid ${isSel || isConn ? rt.color : `${rt.color}60`}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: isSel ? `0 0 16px ${rt.color}50` : 'none', transition: 'border-color 0.15s, box-shadow 0.15s' }}>
                <span style={{ fontSize: 18, color: rt.color }}>{rt.icon}</span>
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: isSel ? rt.color : C.text3, whiteSpace: 'nowrap', letterSpacing: '0.04em' }}>{node.label}</span>
              {isSel && (
                <button onClick={e => { e.stopPropagation(); setConnecting(connecting === node.id ? null : node.id); }}
                  style={{ position: 'absolute', top: -8, right: -20, fontFamily: 'var(--font-mono)', fontSize: 8, color: isConn ? C.cyan : C.text4, background: C.bg3, border: `1px solid ${isConn ? C.cyan : C.line}`, borderRadius: 4, padding: '2px 5px', cursor: 'pointer', letterSpacing: '0.04em' }}>
                  {isConn ? 'WIRING…' : 'WIRE'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Page() {
  const [tab, setTab] = useState<Tab>('generator');

  const TABS: { id: Tab; label: string }[] = [
    { id: 'generator',  label: 'Generator'   },
    { id: 'visualizer', label: 'Visualizer'  },
    { id: 'patterns',   label: 'Patterns'    },
    { id: 'canvas',     label: 'Canvas'      },
  ];

  return (
    <div style={{ background: C.bg, minHeight: '100vh' }}>

      {/* ── Hero ── */}
      <section style={{ position: 'relative', height: 'clamp(360px,42vh,480px)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <HeroCanvas />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 60%, transparent 30%, #080B14 80%)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 80, background: 'linear-gradient(to bottom, transparent, #080B14)', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', zIndex: 10, textAlign: 'center', padding: '0 24px' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.cyan, marginBottom: 18, opacity: 0.8 }}>
            Infrastructure as Code Lab
          </div>
          <h1 style={{ margin: '0 0 16px', fontFamily: 'var(--font-syne)', fontWeight: 800, fontSize: 'clamp(44px,7vw,80px)', letterSpacing: '-0.03em', lineHeight: 1, background: `linear-gradient(135deg, ${C.cyan} 0%, #FFFFFF 40%, ${C.violet} 100%)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Antigravity
          </h1>
          <p style={{ margin: '0 auto', fontSize: 'clamp(14px,1.8vw,17px)', color: C.text3, lineHeight: 1.65, maxWidth: 500 }}>
            Generate, visualize, and compose cloud infrastructure across Terraform, CDK, Pulumi, and Kubernetes
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
            {TOOLS.map(t => (
              <span key={t.id} style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: t.color, background: t.soft, border: `1px solid ${t.color}40`, borderRadius: 5, padding: '4px 10px', letterSpacing: '0.06em' }}>{t.label}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Tabs ── */}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 clamp(16px,4vw,48px)' }}>
        <div style={{ borderBottom: `1px solid ${C.line}`, display: 'flex', gap: 0, marginBottom: 32 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding: '14px 24px', background: 'none', border: 'none', borderBottom: `2px solid ${tab === t.id ? C.cyan : 'transparent'}`, color: tab === t.id ? C.cyan : C.text3, fontFamily: 'var(--font-syne)', fontSize: 13.5, fontWeight: tab === t.id ? 600 : 400, cursor: 'pointer', letterSpacing: '0.03em', transition: 'all 0.15s', marginBottom: -1 }}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ paddingBottom: 80 }}>
          {tab === 'generator'  && <GeneratorTab />}
          {tab === 'visualizer' && <VisualizerTab />}
          {tab === 'patterns'   && <PatternsTab />}
          {tab === 'canvas'     && <CanvasTab />}
        </div>
      </div>

      {/* Footer */}
      <div style={{ borderTop: `1px solid ${C.line}`, padding: '20px clamp(16px,4vw,48px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: 'var(--font-syne)', fontSize: 14, fontWeight: 700, background: `linear-gradient(90deg, ${C.cyan}, ${C.violet})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>ANTIGRAVITY</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: C.text4, letterSpacing: '0.1em' }}>IaC LAB · JOHN3913</span>
      </div>
    </div>
  );
}
