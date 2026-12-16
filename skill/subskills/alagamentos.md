# alagamentos

Monta as camadas do mapa de alagamentos de uma cidade e registra o que falta. A referência completa está em `ALAGAMENTOS.md`.

1. **Chuva:** baixe `https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?uf=<UF>` e filtre pelo `codibge`. As coordenadas de cada estação vêm de `https://mapservices.cemaden.gov.br/MapaInterativoWS/resources/horario/<idestacao>/24`. Os dois endpoints não são oficiais: se mudarem, avise e não invente dados.
2. **Risco:** verifique se a cidade tem setores de risco nas bases do SGB (ArcGIS REST `Risco_Geológico`) e do DataGeo SP ou do órgão estadual equivalente. Se não tiver, registre isso como falha documental.
3. **Ocorrências:** use Defesa Civil, S2iD ou a resposta do pedido de informação, sempre com data e local. Notícias de imprensa entram com nota 1 e com aviso.
4. **Lixo por local:** use os mutirões com nota 2 e o OpenLitterMap (`/api/points` por área). A ausência de dados da prefeitura por local é uma falha documental.
5. **Cruzamento:** só afirme correlação entre lixo e alagamento quando houver dados das duas camadas no mesmo lugar e período. Sem isso, mostre a lacuna.
6. Salve tudo em `cidades/<cidade>/mapa/` com a data da consulta.
