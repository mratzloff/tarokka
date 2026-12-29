# Checks the rules that keep the site and the release role safe. It makes a pretend site, without
# contacting AWS: `tofu -chdir=infra test`.

mock_provider "aws" {
  mock_data "aws_acm_certificate" {
    defaults = {
      arn = "arn:aws:acm:us-east-1:123456789012:certificate/example"
    }
  }

  mock_data "aws_iam_openid_connect_provider" {
    defaults = {
      arn = "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"
    }
  }

  mock_resource "aws_cloudfront_distribution" {
    defaults = {
      arn = "arn:aws:cloudfront::123456789012:distribution/EXAMPLE"
    }
  }

  mock_resource "aws_cloudfront_function" {
    defaults = {
      arn = "arn:aws:cloudfront::123456789012:function/example"
    }
  }

  mock_resource "aws_s3_bucket" {
    defaults = {
      arn = "arn:aws:s3:::tarokka.com"
    }
  }
}

variables {
  account_id = "123456789012"
  is_live    = false
}

run "site" {
  command = apply

  assert {
    condition = alltrue([
      aws_s3_bucket_public_access_block.site.block_public_acls,
      aws_s3_bucket_public_access_block.site.block_public_policy,
      aws_s3_bucket_public_access_block.site.ignore_public_acls,
      aws_s3_bucket_public_access_block.site.restrict_public_buckets,
    ])
    error_message = "The bucket must be private."
  }

  assert {
    condition = alltrue([
      for statement in jsondecode(aws_s3_bucket_policy.site.policy).Statement :
      statement.Effect == "Deny" || (
        statement.Principal.Service == "cloudfront.amazonaws.com" &&
        statement.Condition.StringEquals["AWS:SourceArn"] == aws_cloudfront_distribution.site.arn
      )
    ])
    error_message = "Only this site's distribution can read the files."
  }

  assert {
    condition     = one(aws_s3_bucket_versioning.site.versioning_configuration).status == "Enabled"
    error_message = "The bucket must keep the files that a release replaces."
  }

  assert {
    condition     = one(aws_cloudfront_distribution.site.default_cache_behavior).viewer_protocol_policy == "redirect-to-https"
    error_message = "Every connection must be encrypted."
  }

  assert {
    condition     = one(aws_cloudfront_distribution.site.viewer_certificate).minimum_protocol_version == "TLSv1.2_2021"
    error_message = "Old and unsafe versions of TLS must be refused."
  }

  assert {
    condition     = one(aws_cloudfront_distribution.site.custom_error_response).response_code == 404
    error_message = "A page that does not exist must answer with status 404."
  }
}

run "headers" {
  command = apply

  assert {
    condition = toset(keys(local.security_headers)) == toset([
      "content-security-policy",
      "permissions-policy",
      "referrer-policy",
      "strict-transport-security",
      "x-content-type-options",
    ])
    error_message = "CloudFront sends only these headers. To add one, change main.tf as well."
  }

  assert {
    condition     = strcontains(local.security_headers["content-security-policy"], "script-src 'self';")
    error_message = "Only the site's own scripts can run."
  }

  assert {
    condition = one(
      one(aws_cloudfront_response_headers_policy.site.security_headers_config).strict_transport_security
    ).access_control_max_age_sec == 31536000
    error_message = "Browsers must remember for a year to use only encrypted connections."
  }
}

run "release_role" {
  command = apply

  assert {
    condition = (
      jsondecode(aws_iam_role.github.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:sub"]
      == "repo:mratzloff/tarokka:ref:refs/heads/main"
    )
    error_message = "Only the main branch of this repository can release."
  }

  assert {
    condition = alltrue(flatten([
      for statement in jsondecode(aws_iam_role_policy.github.policy).Statement : [
        for resource in flatten([statement.Resource]) : contains([
          aws_cloudfront_distribution.site.arn,
          aws_s3_bucket.site.arn,
          "${aws_s3_bucket.site.arn}/*",
        ], resource)
      ]
    ]))
    error_message = "A release can change only this site's files and its distribution."
  }

  assert {
    condition = alltrue(flatten([
      for statement in jsondecode(aws_iam_role_policy.github.policy).Statement : [
        for action in flatten([statement.Action]) : !strcontains(action, "*")
      ]
    ]))
    error_message = "The release role must list each thing that it can do."
  }
}
