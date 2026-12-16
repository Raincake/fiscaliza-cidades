# Alagamentos: mapa aberto e cruzamento com o lixo

## Fontes para testar na cidade
| Fonte | O que dá | Acesso |
|---|---|---|
| CEMADEN por UF: `https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?uf=<UF>` | Chuva acumulada por estação. Filtre por `codibge` | JSON, sem chave. Não é API oficial e pode mudar |
| CEMADEN por estação: `https://mapservices.cemaden.gov.br/MapaInterativoWS/resources/horario/<idestacao>/24` | Últimas 24 h, com latitude e longitude | JSON, sem chave |
| Serviço Geológico do Brasil (SGB) | Áreas de risco e cartas de suscetibilidade | Aberto; nem toda cidade está na base |
| Órgão geológico ou ambiental do estado | Risco e inundação | Varia |
| INMET | Estações meteorológicas | Aberto |
| OpenStreetMap (Overpass) | Drenagem mapeada | Aberto |
| S2iD e Atlas Digital de Desastres | Ocorrências com danos | Consulta pública |
| OpenLitterMap | Registros de lixo feitos por cidadãos | Aberto |

## Como o mapa funciona
1. **Chuva:** pluviômetros do CEMADEN.
2. **Ocorrências de alagamento:** só com fonte, data e link (Defesa Civil, S2iD ou imprensa com selo 1).
3. **Bocas de lobo e drenagem:** OpenStreetMap; o cadastro oficial vem pelo pedido P4.
4. **Mutirões verificados:** selo 2.
5. **Lixo recolhido por local:** se a prefeitura não informa, a camada fica vazia, com o aviso "não documentado".

O cruzamento entre lixo e alagamento só aparece quando houver dado das duas camadas no mesmo lugar. Enquanto não houver, a página mostra o que falta.

## Faltas comuns, que viram pedido
- Não há mapa público e aberto dos pontos de alagamento: pedido P5.
- A cidade não está nas bases de risco: peça o Plano Municipal de Redução de Riscos.
- Não há origem do lixo recolhido por local: pedido P3.
