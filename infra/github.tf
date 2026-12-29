# What GitHub can do: replace the site's files, and tell CloudFront about it. It has no AWS key. It
# proves its identity for each run, and only one branch of this repository is accepted.

# Worlds Above Us, another project in the same account, made this. An account can have only one.
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

resource "aws_iam_role" "github" {
  assume_role_policy = jsonencode({
    Statement = [{
      Action = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = var.github_subject
        }
      }
      Effect    = "Allow"
      Principal = { Federated = data.aws_iam_openid_connect_provider.github.arn }
    }]
    Version = "2012-10-17"
  })
  name = "tarokka-github"
}

resource "aws_iam_role_policy" "github" {
  name = "release"
  policy = jsonencode({
    Statement = [
      {
        Action   = "s3:ListBucket"
        Effect   = "Allow"
        Resource = aws_s3_bucket.site.arn
      },
      {
        Action   = ["s3:DeleteObject", "s3:PutObject"]
        Effect   = "Allow"
        Resource = "${aws_s3_bucket.site.arn}/*"
      },
      {
        Action   = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"]
        Effect   = "Allow"
        Resource = aws_cloudfront_distribution.site.arn
      },
    ]
    Version = "2012-10-17"
  })
  role = aws_iam_role.github.id
}
