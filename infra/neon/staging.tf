# Staging (ADR-046): una rama de Neon con su propio cómputo y una base vacía. La API de staging usa solo
# valora_staging, que se llena con las migraciones.
#
# La rama se creó el 29-nov-2026 desde la consola con «Branch schema only», para no copiar datos de
# producción, y este archivo no declara esa opción: antes de un apply hay que importar los tres recursos
# (si no, falla por nombre repetido o crearía una rama con los datos). Tras importar, `terraform plan` no
# debe proponer reemplazos.
resource "neon_branch" "staging" {
  project_id = neon_project.valora.id
  name       = "staging"
}

resource "neon_endpoint" "staging" {
  project_id = neon_project.valora.id
  branch_id  = neon_branch.staging.id
  type       = "read_write"
}

resource "neon_database" "staging" {
  project_id = neon_project.valora.id
  branch_id  = neon_branch.staging.id
  name       = "valora_staging"
  owner_name = var.role_name

  # El rol del dueño llega a la rama con su cómputo: la base se crea cuando ya existe.
  depends_on = [neon_endpoint.staging]
}

# Secreto: va en NEON_DATABASE_URL_STAGING (GitHub, entorno staging) y en DATABASE_URL del servicio
# valora-api-staging de Render. El rol y su contraseña son los mismos de la rama main.
output "staging_database_url" {
  description = "DATABASE_URL de la API de staging."
  value = format(
    "postgresql://%s:%s@%s/%s?sslmode=require",
    var.role_name,
    neon_project.valora.database_password,
    neon_endpoint.staging.host,
    neon_database.staging.name,
  )
  sensitive = true
}
