export async function up(knex) {
  await knex.schema.createTable('contacts', (t) => {
    t.increments('id');
    t.uuid('workspace_id').notNullable().references('workspaces.id');
    t.string('name').notNullable();
    t.string('email').notNullable();
    t.string('company').nullable();
    t.uuid('created_by').notNullable().references('members.id');
    t.timestamp('created_at').defaultTo(knex.fn.now());
    t.unique(['workspace_id', 'email']);
  });
  await knex.schema.createTable('jobs', (t) => {
    t.bigIncrements('id');
    t.string('kind').notNullable();
    t.jsonb('payload').notNullable();
    t.enu('status', ['queued', 'running', 'done', 'failed']).notNullable();
    t.uuid('workspace_id').nullable();
    t.uuid('created_by').nullable();
    t.jsonb('result').nullable();
    t.timestamp('started_at').nullable();
    t.timestamp('finished_at').nullable();
    t.index(['kind', 'status']);
  });
}

export async function down(knex) {
  await knex.schema.dropTable('jobs');
  await knex.schema.dropTable('contacts');
}
