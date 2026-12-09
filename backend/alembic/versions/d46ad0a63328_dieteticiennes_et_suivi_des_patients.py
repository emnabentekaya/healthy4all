"""dieteticiennes et suivi des patients

Dietitian accounts (validated by an admin), follow-up requests, the patient file, and orders
composed by a dietitian (portions per line, several diets, no budget).

Generated with --autogenerate, then adjusted by hand:
- new NOT NULL columns get a server default, so the rows already in the tables are valid;
- `commande.regime_id` becomes the list `commande.regimes`: each existing order keeps its diet;
- foreign keys are named, so the downgrade can drop them.

Revision ID: d46ad0a63328
Revises: 98b1045fbe3b
Create Date: 2026-12-09 23:26:20.359280

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel  # noqa: F401  (column types of SQLModel, e.g. AutoString)


# revision identifiers, used by Alembic.
revision: str = 'd46ad0a63328'
down_revision: Union[str, Sequence[str], None] = '98b1045fbe3b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('dossier_patient',
    sa.Column('utilisateur_id', sa.Integer(), nullable=False),
    sa.Column('sexe', sqlmodel.sql.sqltypes.AutoString(length=10), nullable=False),
    sa.Column('age', sa.Integer(), nullable=False),
    sa.Column('taille', sa.Integer(), nullable=False),
    sa.Column('poids', sa.Float(), nullable=False),
    sa.Column('activite', sqlmodel.sql.sqltypes.AutoString(length=20), nullable=False),
    sa.Column('regimes', sa.JSON(), nullable=False),
    sa.Column('notes', sqlmodel.sql.sqltypes.AutoString(length=500), nullable=False),
    sa.Column('allergenes', sa.JSON(), nullable=False),
    sa.Column('aliments_exclus', sa.JSON(), nullable=False),
    sa.Column('objectifs', sa.JSON(), nullable=False),
    sa.Column('cree_le', sa.DateTime(timezone=True), nullable=False),
    sa.Column('modifie_le', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['utilisateur_id'], ['utilisateur.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('utilisateur_id')
    )

    # Accounts: existing ones (clients, admins) are active and asked for no follow-up.
    op.alter_column('utilisateur', 'role',
               existing_type=sa.VARCHAR(length=10),
               type_=sqlmodel.sql.sqltypes.AutoString(length=20),
               existing_nullable=False)
    op.add_column('utilisateur', sa.Column('statut', sqlmodel.sql.sqltypes.AutoString(length=12), nullable=False, server_default='actif'))
    op.add_column('utilisateur', sa.Column('numero_professionnel', sqlmodel.sql.sqltypes.AutoString(length=40), nullable=True))
    op.add_column('utilisateur', sa.Column('souhaite_suivi', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('utilisateur', sa.Column('nutritionniste_id', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_utilisateur_nutritionniste_id'), 'utilisateur', ['nutritionniste_id'], unique=False)
    op.create_index(op.f('ix_utilisateur_statut'), 'utilisateur', ['statut'], unique=False)
    op.create_foreign_key('fk_utilisateur_nutritionniste', 'utilisateur', 'utilisateur', ['nutritionniste_id'], ['id'], ondelete='SET NULL')

    # Orders: the single diet becomes a list holding it; budget may now be empty (dietitian's weeks).
    op.add_column('commande', sa.Column('regimes', sa.JSON(), nullable=True))
    op.execute("UPDATE commande SET regimes = json_build_array(regime_id)")
    op.alter_column('commande', 'regimes', existing_type=sa.JSON(), nullable=False)
    op.drop_column('commande', 'regime_id')
    op.alter_column('commande', 'budget',
               existing_type=sa.NUMERIC(precision=8, scale=3),
               nullable=True)
    op.add_column('commande', sa.Column('nutritionniste_id', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_commande_nutritionniste_id'), 'commande', ['nutritionniste_id'], unique=False)
    op.create_foreign_key('fk_commande_nutritionniste', 'commande', 'utilisateur', ['nutritionniste_id'], ['id'], ondelete='SET NULL')
    op.add_column('ligne_commande', sa.Column('proteine', sa.Float(), nullable=True))
    op.add_column('ligne_commande', sa.Column('glucide', sa.Float(), nullable=True))


def downgrade() -> None:
    """Downgrade schema. Dietitians' weeks lose their portions; each order keeps its first diet."""
    op.drop_column('ligne_commande', 'glucide')
    op.drop_column('ligne_commande', 'proteine')
    op.drop_constraint('fk_commande_nutritionniste', 'commande', type_='foreignkey')
    op.drop_index(op.f('ix_commande_nutritionniste_id'), table_name='commande')
    op.drop_column('commande', 'nutritionniste_id')
    # A week without budget can't go back to a NOT NULL budget: those weeks are removed first.
    op.execute("DELETE FROM commande WHERE budget IS NULL")
    op.alter_column('commande', 'budget',
               existing_type=sa.NUMERIC(precision=8, scale=3),
               nullable=False)
    op.add_column('commande', sa.Column('regime_id', sa.VARCHAR(length=40), nullable=True))
    op.execute("UPDATE commande SET regime_id = regimes->>0")
    op.alter_column('commande', 'regime_id', existing_type=sa.VARCHAR(length=40), nullable=False)
    op.drop_column('commande', 'regimes')

    op.drop_constraint('fk_utilisateur_nutritionniste', 'utilisateur', type_='foreignkey')
    op.drop_index(op.f('ix_utilisateur_statut'), table_name='utilisateur')
    op.drop_index(op.f('ix_utilisateur_nutritionniste_id'), table_name='utilisateur')
    op.drop_column('utilisateur', 'nutritionniste_id')
    op.drop_column('utilisateur', 'souhaite_suivi')
    op.drop_column('utilisateur', 'numero_professionnel')
    op.drop_column('utilisateur', 'statut')
    op.execute("DELETE FROM utilisateur WHERE role = 'nutritionniste'")
    op.alter_column('utilisateur', 'role',
               existing_type=sqlmodel.sql.sqltypes.AutoString(length=20),
               type_=sa.VARCHAR(length=10),
               existing_nullable=False)
    op.drop_table('dossier_patient')
