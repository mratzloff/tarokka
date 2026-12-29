variable "account_id" {
  description = "The AWS account to use."
  type        = string
}

variable "domain" {
  default     = "tarokka.com"
  description = "The site's domain. The bucket has the same name."
  type        = string
}

variable "github_subject" {
  default     = "repo:mratzloff/tarokka:ref:refs/heads/main"
  description = "How GitHub identifies the only branch that can release the site."
  type        = string
}

variable "is_live" {
  default     = true
  description = "Whether this is the live site: it takes over what already exists, and nothing can delete it. The tests turn this off, because they make a pretend site and delete it."
  type        = bool
}
