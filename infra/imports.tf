# What already existed when OpenTofu took over. After the first `pnpm prod setup`, nothing uses this
# file.

import {
  for_each = toset(var.is_live ? [var.domain] : [])
  id       = each.value
  to       = aws_s3_bucket.site
}

import {
  for_each = toset(var.is_live ? [var.domain] : [])
  id       = each.value
  to       = aws_s3_bucket_policy.site
}

import {
  for_each = toset(var.is_live ? [var.domain] : [])
  id       = each.value
  to       = aws_s3_bucket_public_access_block.site
}

import {
  for_each = toset(var.is_live ? ["E1U4U7XNVX3RC5"] : [])
  id       = each.value
  to       = aws_cloudfront_origin_access_control.site
}

import {
  for_each = toset(var.is_live ? ["EXB6TJ6UVCA38"] : [])
  id       = each.value
  to       = aws_cloudfront_distribution.site
}

import {
  for_each = toset(var.is_live ? [var.domain, "www.${var.domain}"] : [])
  id       = "${data.aws_route53_zone.main.zone_id}_${each.value}_A"
  to       = aws_route53_record.site["${each.value} A"]
}
