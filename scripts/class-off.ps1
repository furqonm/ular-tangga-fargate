# After class: deletes everything class-on.ps1 and the pipeline made. The code on GitHub stays.
param(
    [string]$AwsProfile = 'default',
    [string]$Region = 'us-east-1',
    [string]$Stack = 'ular-tangga'
)
. "$PSScriptRoot\common.ps1"

# Works again after a deletion that stopped half way: then the bucket may be gone already
$bucket = Invoke-Aws cloudformation list-stack-resources --stack-name $Stack --query "StackResourceSummaries[?LogicalResourceId=='Artifacts' && ResourceStatus!='DELETE_COMPLETE'].PhysicalResourceId | [0]"
if ((Read-Host "Delete the stack $Stack in $Region with its images and artifacts? (yes)") -ne 'yes') { return }
if ($bucket -ne 'None') { Invoke-Aws s3 rm "s3://$bucket" --recursive | Out-Null }   # a bucket with files in it cannot be deleted
Invoke-Aws cloudformation delete-stack --stack-name $Stack
'Deleting, about 5 to 10 minutes...'
Invoke-Aws cloudformation wait stack-delete-complete --stack-name $Stack
# The pipeline registered these, so the stack does not know them
$left = (Invoke-Aws ecs list-task-definitions --family-prefix $Stack --query 'taskDefinitionArns') -split '\s+' | Where-Object { $_ -like 'arn:*' }
foreach ($arn in $left) { Invoke-Aws ecs deregister-task-definition --task-definition $arn --query 'taskDefinition.status' | Out-Null }
'Done: nothing of the class demo costs money any more.'
