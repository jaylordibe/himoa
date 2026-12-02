export async function up(knex) {
  await knex.schema.createTable('workspaces', (t) => {
    t.uuid('id').primary();
    t.string('name').notNullable();
  });
  await knex.schema.createTable('files', (t) => {
    t.uuid('id').primary();
    t.uuid('workspace_id').notNullable().references('workspaces.id');
    t.uuid('uploaded_by').notNullable();
    t.string('type').notNullable();
    t.integer('size').notNullable();
    t.timestamp('created_at').defaultTo(knex.fn.now());
  });
  await knex.schema.createTable('members', (t) => {
    t.uuid('id').primary();
    t.uuid('workspace_id').notNullable().references('workspaces.id');
    t.string('display_name').notNullable();
    t.string('email').notNullable();
    t.enu('role', ['member', 'admin']).notNullable().defaultTo('member');
    t.uuid('avatar_file_id').nullable().references('files.id');
    t.timestamp('created_at').defaultTo(knex.fn.now());
    t.unique(['workspace_id', 'email']);
  });
  await knex.schema.createTable('sessions', (t) => {
    t.string('token').primary();
    t.uuid('member_id').notNullable().references('members.id');
    t.timestamp('expires_at').notNullable();
  });
}

export async function down(knex) {
  await knex.schema.dropTable('sessions');
  await knex.schema.dropTable('members');
  await knex.schema.dropTable('files');
  await knex.schema.dropTable('workspaces');
}
