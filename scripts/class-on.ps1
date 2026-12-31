# Before class: creates everything in AWS (about 5 minutes) and starts the pipeline. Costs about 1.2 USD a day until class-off.ps1.
param(
    [Parameter(Mandatory)] [string]$Repository,   # owner/name on GitHub
    [string]$ConnectionName = 'GitHubFurqon',
    [string]$AwsProfile = 'default',
    [string]$Region = 'us-east-1',
    [string]$Stack = 'ular-tangga'
)
. "$PSScriptRoot\common.ps1"

$connection = Invoke-Aws codeconnections list-connections --query "Connections[?ConnectionName=='$ConnectionName' && ConnectionStatus=='AVAILABLE'].ConnectionArn | [0]"
if ($connection -eq 'None') { throw "No connection $ConnectionName that is AVAILABLE" }
$vpc = Invoke-Aws ec2 describe-vpcs --filters 'Name=is-default,Values=true' --query 'Vpcs[0].VpcId'
if ($vpc -eq 'None') { throw "No default VPC in $Region" }
$subnets = (Invoke-Aws ec2 describe-subnets --filters "Name=vpc-id,Values=$vpc" 'Name=default-for-az,Values=true' --query 'sort_by(Subnets,&AvailabilityZone)[:2].SubnetId') -split '\s+' -join ','

Invoke-Aws cloudformation deploy --stack-name $Stack --template-file "$PSScriptRoot\..\infra\stack.yaml" --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset `
    --tags "project=$Stack" --parameter-overrides "VpcId=$vpc" "Subnets=$subnets" "ConnectionArn=$connection" "Repository=$Repository"
Invoke-Aws cloudformation describe-stacks --stack-name $Stack --query 'Stacks[0].Outputs[].[OutputKey,OutputValue]'
