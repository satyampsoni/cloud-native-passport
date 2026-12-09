-- The passport field is now "Project" (a single project name), defaulting to Kubernetes.
alter table public.passports alter column membership set default 'Kubernetes';
update public.passports set membership = 'Kubernetes' where membership in ('Still exploring', 'Community Member');
