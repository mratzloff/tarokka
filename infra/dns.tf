# The domain's zone and its certificate were made by hand, and nothing here changes them. AWS renews the
# certificate by itself for as long as the two records that begin with "_" stay in the zone.

data "aws_route53_zone" "main" {
  name = var.domain
}

data "aws_acm_certificate" "site" {
  domain   = var.domain
  region   = "us-east-1" # The only region that CloudFront takes certificates from.
  statuses = ["ISSUED"]
}

resource "aws_route53_record" "site" {
  for_each = {
    for pair in setproduct([var.domain, "www.${var.domain}"], ["A", "AAAA"]) :
    "${pair[0]} ${pair[1]}" => { name = pair[0], type = pair[1] }
  }

  name    = each.value.name
  type    = each.value.type
  zone_id = data.aws_route53_zone.main.zone_id

  alias {
    evaluate_target_health = false
    name                   = aws_cloudfront_distribution.site.domain_name
    zone_id                = aws_cloudfront_distribution.site.hosted_zone_id
  }
}

# The domain has no email. These records say so, so that other mail servers reject forged mail.
resource "aws_route53_record" "no_email" {
  for_each = {
    "*._domainkey.${var.domain}" = { records = ["v=DKIM1; p="], type = "TXT" }
    "_dmarc.${var.domain}"       = { records = ["v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s"], type = "TXT" }
    "mx"                         = { records = ["0 ."], type = "MX" }
    "spf"                        = { records = ["v=spf1 -all"], type = "TXT" }
  }

  name    = contains(["mx", "spf"], each.key) ? var.domain : each.key
  records = each.value.records
  ttl     = 3600
  type    = each.value.type
  zone_id = data.aws_route53_zone.main.zone_id
}

# Only Amazon can issue certificates for the domain.
resource "aws_route53_record" "certificate_authority" {
  name    = var.domain
  records = ["0 issue \"amazon.com\"", "0 issuewild \";\""]
  ttl     = 3600
  type    = "CAA"
  zone_id = data.aws_route53_zone.main.zone_id
}
