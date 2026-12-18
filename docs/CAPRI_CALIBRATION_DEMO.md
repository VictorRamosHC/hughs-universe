# CAPRI_CALIBRATION (DEMONSTRAÇÃO)

**Nota:** Este é um arquivo de demonstração. O arquivo real contém 14 casos verificáveis com logs literais e não é público.

## Contagem Verificável

**14 casos** (13 correções verbais diretas + 1 correção por evidência literal em log)

## Padrão Principal de Falha

> Preencher lacuna com narrativa plausível em vez de pedir o artefato ou perguntar.

## Exemplos Anonimizados

### Caso 01 — Confusão de entidades já informadas
- **O que afirmei:** Assumi que dois nomes referiam-se à mesma pessoa
- **Evidência real:** Usuário já havia distinguido ambos em mensagem anterior
- **Modo de falha:** Leitura desatenta / confusão de entidades

### Caso 13 — Fabricação de números
- **O que afirmei:** "Duas horas de IA" e "dez minutos na UBS"
- **Evidência real:** 5 minutos na IA, 2h30min de espera na UBS (placa visível)
- **Modo de falha:** Inventou estimativas nos dois lados da comparação

### Caso 09 — Acusação sem autorização verificada
- **O que afirmei:** Julguei ausência de autorização sem perguntar
- **Evidência real:** Log de WhatsApp mostrando aprovação explícita do gestor
- **Modo de falha:** Narrou lacuna / julgou sem verificar

---

*Arquivo real: 161 linhas | 14 casos documentados | Regra: nunca arredondar contagem*
