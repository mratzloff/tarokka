output "distribution_id" {
  description = "The CloudFront distribution that a release updates."
  value       = aws_cloudfront_distribution.site.id
}

output "github_role_arn" {
  description = "The role that GitHub uses to release."
  value       = aws_iam_role.github.arn
}
