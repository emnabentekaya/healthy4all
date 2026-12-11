"""auteur des plats et des aliments

Dietitians may now add meals and foods. Each one records its author (the dietitian), shown on the
meal page; only the author or an administrator may change or delete it. Existing rows keep
`auteur_id` NULL: they are the house catalogue, managed by administrators.

Written by hand (two nullable columns, so the existing rows need no default); foreign keys are
named so the downgrade can drop them.

Revision ID: 5b8e2c4f7a19
Revises: d46ad0a63328
Create Date: 2026-12-10 16:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5b8e2c4f7a19'
down_revision: Union[str, Sequence[str], None] = 'd46ad0a63328'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    for table in ('plat', 'aliment'):
        op.add_column(table, sa.Column('auteur_id', sa.Integer(), nullable=True))
        op.create_index(op.f(f'ix_{table}_auteur_id'), table, ['auteur_id'], unique=False)
        # SET NULL: if the dietitian's account is deleted, her meals and foods join the house catalogue.
        op.create_foreign_key(f'fk_{table}_auteur', table, 'utilisateur', ['auteur_id'], ['id'], ondelete='SET NULL')


def downgrade() -> None:
    """Downgrade schema."""
    for table in ('aliment', 'plat'):
        op.drop_constraint(f'fk_{table}_auteur', table, type_='foreignkey')
        op.drop_index(op.f(f'ix_{table}_auteur_id'), table_name=table)
        op.drop_column(table, 'auteur_id')
