-- Creates the API's PostgreSQL user and database, for local development.
-- Run once as the postgres superuser (psql asks for its password):
--   & 'C:\Program Files\PostgreSQL\16\bin\psql.exe' -U postgres -h localhost -f creer-base.sql
-- Safe to run again: it only creates what is missing, and puts the user's password back to the
-- development value of .env.example (never a real password).

\set ON_ERROR_STOP on

-- The user: created if missing (\gexec runs the text the SELECT returns, if any).
SELECT 'CREATE ROLE healthy LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'healthy')\gexec

ALTER ROLE healthy WITH LOGIN PASSWORD 'changez-moi';

-- The database, owned by that user. CREATE DATABASE can't run inside a function or a
-- transaction block, hence \gexec rather than a DO block.
SELECT 'CREATE DATABASE healthy_for_all OWNER healthy ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'healthy_for_all')\gexec

\echo 'Utilisateur healthy et base healthy_for_all prêts.'
