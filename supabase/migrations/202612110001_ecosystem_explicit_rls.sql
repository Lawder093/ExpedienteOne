-- RLS explícito para cada tabla del núcleo, incluida la bitácora interna de migración.
-- No elimina datos ni cambia las políticas funcionales existentes.
begin;
alter table public.reclutadores enable row level security;
alter table public.baterias enable row level security;
alter table public.sesiones_evaluacion enable row level security;
alter table public.eventos_seguridad enable row level security;
alter table public.microhub_admins enable row level security;
alter table public.micro_profiles enable row level security;
alter table public.micro_sessions enable row level security;
alter table public.micro_organizations enable row level security;
alter table public.micro_workspaces enable row level security;
alter table public.micro_memberships enable row level security;
alter table public.micro_workspace_memberships enable row level security;
alter table public.micro_global_roles enable row level security;
alter table public.micro_modules enable row level security;
alter table public.micro_packages enable row level security;
alter table public.micro_package_modules enable row level security;
alter table public.micro_contracts enable row level security;
alter table public.micro_contract_modules enable row level security;
alter table public.micro_payments enable row level security;
alter table public.micro_invitations enable row level security;
alter table public.micro_admin_events enable row level security;
alter table public.blog_posts enable row level security;
alter table public.micro_migration_markers enable row level security;
-- Sin acceso directo desde clientes, incluso si hubiera grants heredados de PUBLIC.
revoke all on public.micro_migration_markers from public,anon,authenticated;
grant all on public.micro_migration_markers to service_role;
notify pgrst,'reload schema';
commit;
