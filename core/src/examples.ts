// Example plans in the format of `terraform show -json`, written by hand for
// the app's examples and the tests. They are labelled as examples wherever
// they appear.

type Obj = Record<string, unknown>

function rc(address: string, actions: string[], before: Obj | null, after: Obj | null, extra: Obj = {}): Obj {
  const parts = address.split('.')
  const isModule = parts[0] === 'module'
  const type = isModule ? parts[2] : parts[0]
  const name = isModule ? parts[3] : parts[1]
  return {
    address,
    ...(isModule ? { module_address: `module.${parts[1]}` } : {}),
    mode: 'managed',
    type,
    name: name!.replace(/\[.*$/, ''),
    provider_name: 'registry.terraform.io/hashicorp/aws',
    change: {
      actions,
      before,
      after,
      after_unknown: extra.after_unknown ?? {},
      before_sensitive: extra.before_sensitive ?? {},
      after_sensitive: extra.after_sensitive ?? {},
      ...(extra.replace_paths ? { replace_paths: extra.replace_paths } : {}),
    },
    ...(extra.action_reason ? { action_reason: extra.action_reason } : {}),
    ...(extra.previous_address ? { previous_address: extra.previous_address } : {}),
  }
}

const tags = { service: 'orders', team: 'payments' }

const ordersDb = {
  identifier: 'orders-prod',
  engine: 'postgres',
  engine_version: '16.3',
  instance_class: 'db.r6g.large',
  allocated_storage: 200,
  storage_encrypted: false,
  deletion_protection: true,
  skip_final_snapshot: false,
  backup_retention_period: 7,
  publicly_accessible: false,
  username: 'orders',
  password: 'example-not-a-real-password',
  tags,
}

const jobsQueue = {
  name: 'orders-jobs',
  visibility_timeout_seconds: 300,
  message_retention_seconds: 1209600,
  delay_seconds: 0,
  fifo_queue: false,
  sqs_managed_sse_enabled: true,
  tags,
  arn: 'arn:aws:sqs:eu-central-1:111122223333:orders-jobs',
  id: 'https://sqs.eu-central-1.amazonaws.com/111122223333/orders-jobs',
  url: 'https://sqs.eu-central-1.amazonaws.com/111122223333/orders-jobs',
}

const workerPolicyBefore = JSON.stringify({
  Version: '2012-10-17',
  Statement: [{ Effect: 'Allow', Action: ['s3:GetObject', 's3:PutObject'], Resource: 'arn:aws:s3:::orders-exports/*' }],
})
const workerPolicyAfter = JSON.stringify({
  Version: '2012-10-17',
  Statement: [
    { Effect: 'Allow', Action: ['s3:*'], Resource: '*' },
    { Effect: 'Allow', Action: ['sqs:ReceiveMessage', 'sqs:DeleteMessage'], Resource: 'arn:aws:sqs:eu-central-1:111122223333:orders-jobs' },
  ],
})

const sshRule = { cidr_blocks: ['0.0.0.0/0'], description: 'ssh', from_port: 22, to_port: 22, protocol: 'tcp', ipv6_cidr_blocks: [], prefix_list_ids: [], security_groups: [], self: false }
const httpsRule = { cidr_blocks: ['10.0.0.0/16'], description: 'https from vpc', from_port: 443, to_port: 443, protocol: 'tcp', ipv6_cidr_blocks: [], prefix_list_ids: [], security_groups: [], self: false }

/** A pull request that moves the queue into a module, turns on encryption, and widens access. */
export const ordersPlan = {
  format_version: '1.2',
  terraform_version: '1.9.8',
  resource_changes: [
    rc('aws_db_instance.orders', ['delete', 'create'], { ...ordersDb, id: 'db-ABCDEFGHIJ', arn: 'arn:aws:rds:eu-central-1:111122223333:db:orders-prod' }, { ...ordersDb, storage_encrypted: true }, {
      replace_paths: [['storage_encrypted']],
      action_reason: 'replace_because_cannot_update',
      after_unknown: { id: true, arn: true, endpoint: true, address: true },
      before_sensitive: { password: true },
      after_sensitive: { password: true },
    }),
    rc('aws_sqs_queue.jobs', ['delete'], jobsQueue, null, { action_reason: 'delete_because_no_resource_config' }),
    rc('module.queues.aws_sqs_queue.jobs', ['create'], null, { ...jobsQueue, arn: undefined, id: undefined, url: undefined }, { after_unknown: { arn: true, id: true, url: true } }),
    rc('aws_security_group.bastion', ['update'], { name: 'bastion', description: 'bastion host', ingress: [httpsRule], tags }, { name: 'bastion', description: 'bastion host', ingress: [httpsRule, sshRule], tags }),
    rc('aws_iam_role_policy.worker', ['update'], { name: 'orders-worker', role: 'orders-worker', policy: workerPolicyBefore }, { name: 'orders-worker', role: 'orders-worker', policy: workerPolicyAfter }),
    rc('aws_s3_bucket_versioning.exports', ['update'], { bucket: 'orders-exports', versioning_configuration: [{ status: 'Enabled', mfa_delete: '' }] }, { bucket: 'orders-exports', versioning_configuration: [{ status: 'Suspended', mfa_delete: '' }] }),
    rc('aws_secretsmanager_secret_version.stripe', ['update'], { secret_id: 'orders/stripe', secret_string: 'sk_example_old', version_stages: ['AWSCURRENT'] }, { secret_id: 'orders/stripe', secret_string: 'sk_example_new', version_stages: ['AWSCURRENT'] }, {
      before_sensitive: { secret_string: true },
      after_sensitive: { secret_string: true },
    }),
    rc('aws_instance.web[0]', ['create', 'delete'], { ami: 'ami-0a1b2c3d4e5f60001', instance_type: 't3.medium', tags }, { ami: 'ami-0a1b2c3d4e5f60002', instance_type: 't3.medium', tags }, {
      replace_paths: [['ami']],
      action_reason: 'replace_because_cannot_update',
      after_unknown: { id: true, private_ip: true },
    }),
    rc('aws_lambda_function.thumbnails', ['update'], { function_name: 'orders-thumbnails', memory_size: 512, timeout: 30, runtime: 'nodejs20.x', tags }, { function_name: 'orders-thumbnails', memory_size: 1024, timeout: 30, runtime: 'nodejs22.x', tags }),
    rc('aws_cloudwatch_metric_alarm.queue_age', ['create'], null, { alarm_name: 'orders-jobs-age', metric_name: 'ApproximateAgeOfOldestMessage', threshold: 600, tags }, { after_unknown: { arn: true, id: true } }),
    rc('module.storage.aws_s3_bucket.logs', ['no-op'], { bucket: 'orders-logs', tags }, { bucket: 'orders-logs', tags }, { previous_address: 'aws_s3_bucket.logs' }),
    rc('aws_route53_record.api', ['no-op'], { name: 'api.orders.example.com', type: 'A' }, { name: 'api.orders.example.com', type: 'A' }),
  ],
  resource_drift: [],
}

/** A routine change: tags and sizes, nothing replaced. */
export const tagsPlan = {
  format_version: '1.2',
  terraform_version: '1.9.8',
  resource_changes: [
    rc('aws_lambda_function.thumbnails', ['update'], { function_name: 'orders-thumbnails', memory_size: 512, tags }, { function_name: 'orders-thumbnails', memory_size: 768, tags: { ...tags, cost_center: 'cc-42' } }),
    rc('aws_sqs_queue.jobs', ['update'], { ...jobsQueue }, { ...jobsQueue, tags: { ...tags, cost_center: 'cc-42' } }),
    rc('aws_cloudwatch_log_group.api', ['update'], { name: '/orders/api', retention_in_days: 14, tags }, { name: '/orders/api', retention_in_days: 30, tags }),
    rc('aws_db_instance.orders', ['no-op'], ordersDb, ordersDb, { before_sensitive: { password: true }, after_sensitive: { password: true } }),
  ],
  resource_drift: [],
}

export const EXAMPLES = [
  { id: 'orders', name: 'Orders service: queue moved into a module', plan: ordersPlan },
  { id: 'tags', name: 'Orders service: tags and sizes', plan: tagsPlan },
] as const
