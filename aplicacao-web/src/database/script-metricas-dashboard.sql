-- Atualiza um banco que já existe com as colunas das métricas por dashboard.
-- Quem cria o banco do zero pelo script-tabelas.sql não precisa rodar este script.
--
-- O DEFAULT 'produtor' serve só para as análises que já existem: uma coluna NOT NULL
-- nova precisa de um valor nas linhas antigas, e antes desta mudança toda análise
-- era do Produtor (a tela de Métricas só tinha os filtros de características musicais).

USE beatwise;

ALTER TABLE metricaDash
  ADD COLUMN dashboard VARCHAR(20) NOT NULL DEFAULT 'produtor',
  ADD COLUMN filtrosDashboard TEXT NULL;
