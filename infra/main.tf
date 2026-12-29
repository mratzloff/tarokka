# Everything that serves tarokka.com: a private bucket with the files, and CloudFront in front of it.
# `pnpm prod plan` shows changes and `pnpm prod apply` makes them. Both supply the account and the name
# of the bucket that holds OpenTofu's state.

terraform {
  required_version = ">= 1.12"

  backend "s3" {
    encrypt      = true
    key          = "production.tfstate"
    region       = "us-west-2"
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }
}

provider "aws" {
  # Refuses to touch any other AWS account.
  allowed_account_ids = [var.account_id]
  region              = "us-west-2"

  default_tags {
    tags = {
      project = "tarokka"
    }
  }
}

locals {
  # `pnpm preview` sends the same headers, so the browser tests check them.
  security_headers = jsondecode(file("${path.module}/security-headers.json"))
}

# --- The files -------------------------------------------------------------------------------------

resource "aws_s3_bucket" "site" {
  bucket = var.domain

  lifecycle {
    prevent_destroy = var.is_live
  }
}

resource "aws_s3_bucket_public_access_block" "site" {
  block_public_acls       = true
  block_public_policy     = true
  bucket                  = aws_s3_bucket.site.id
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Only the bucket's policy decides who can use the files.
resource "aws_s3_bucket_ownership_controls" "site" {
  bucket = aws_s3_bucket.site.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# Keeps replaced and deleted files for 30 days, in case a release removes something by mistake.
resource "aws_s3_bucket_versioning" "site" {
  bucket = aws_s3_bucket.site.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "site" {
  bucket = aws_s3_bucket_versioning.site.id

  rule {
    id     = "delete-old-versions"
    status = "Enabled"

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }

    expiration {
      expired_object_delete_marker = true
    }

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket = aws_s3_bucket.site.id
  policy = jsonencode({
    Statement = [
      {
        Action    = "s3:GetObject"
        Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.site.arn } }
        Effect    = "Allow"
        Principal = { Service = "cloudfront.amazonaws.com" }
        Resource  = "${aws_s3_bucket.site.arn}/*"
        Sid       = "AllowCloudFront"
      },
      {
        # Without this, CloudFront cannot tell a missing file (404) from a private one (403).
        Action    = "s3:ListBucket"
        Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.site.arn } }
        Effect    = "Allow"
        Principal = { Service = "cloudfront.amazonaws.com" }
        Resource  = aws_s3_bucket.site.arn
        Sid       = "AllowCloudFrontToFindMissingFiles"
      },
      {
        Action    = "s3:*"
        Condition = { Bool = { "aws:SecureTransport" = "false" } }
        Effect    = "Deny"
        Principal = "*"
        Resource  = [aws_s3_bucket.site.arn, "${aws_s3_bucket.site.arn}/*"]
        Sid       = "RequireEncryptedConnections"
      },
    ]
    Version = "2012-10-17"
  })
}

# --- CloudFront ------------------------------------------------------------------------------------

resource "aws_cloudfront_origin_access_control" "site" {
  description                       = "Lets CloudFront read the private bucket"
  name                              = "tarokka.com.s3.amazonaws.com"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_function" "viewer_request" {
  code    = file("${path.module}/viewer-request.js")
  comment = "Finds the app's pages, and redirects www"
  name    = "tarokka-viewer-request"
  runtime = "cloudfront-js-2.0"
}

resource "aws_cloudfront_response_headers_policy" "site" {
  comment = "Security headers for ${var.domain}"
  name    = "tarokka-security-headers"

  security_headers_config {
    content_security_policy {
      content_security_policy = local.security_headers["content-security-policy"]
      override                = true
    }

    content_type_options {
      override = true
    }

    referrer_policy {
      override        = true
      referrer_policy = local.security_headers["referrer-policy"]
    }

    strict_transport_security {
      access_control_max_age_sec = tonumber(trimprefix(local.security_headers["strict-transport-security"], "max-age="))
      override                   = true
    }
  }

  custom_headers_config {
    items {
      header   = "permissions-policy"
      override = true
      value    = local.security_headers["permissions-policy"]
    }
  }
}

# Follows the cache times that a release gives to each file.
data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

resource "aws_cloudfront_distribution" "site" {
  aliases             = [var.domain, "www.${var.domain}"]
  comment             = var.domain
  default_root_object = "index.html"
  enabled             = true
  http_version        = "http2and3"
  is_ipv6_enabled     = true
  price_class         = "PriceClass_All"

  # The app shows its own page for an address that does not exist.
  custom_error_response {
    error_caching_min_ttl = 60
    error_code            = 404
    response_code         = 404
    response_page_path    = "/index.html"
  }

  default_cache_behavior {
    allowed_methods            = ["GET", "HEAD"]
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id
    target_origin_id           = "S3-tarokka.com"
    viewer_protocol_policy     = "redirect-to-https"

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.viewer_request.arn
    }
  }

  origin {
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
    origin_id                = "S3-tarokka.com"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = data.aws_acm_certificate.site.arn
    minimum_protocol_version = "TLSv1.2_2021"
    ssl_support_method       = "sni-only"
  }

  lifecycle {
    prevent_destroy = var.is_live
  }
}
