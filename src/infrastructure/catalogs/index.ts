// Catálogos oficiales del Ministerio de Hacienda (CAT-002 … CAT-022).
export interface CatalogoItem { codigo: string; nombre: string }

export interface CatalogoConDepartamento { codigo: string; nombre: string; departamento: string }

export const departamentos: CatalogoItem[] = [
  {
    "codigo": "00",
    "nombre": "Otro (Para extranjeros)"
  },
  {
    "codigo": "01",
    "nombre": "Ahuachapán"
  },
  {
    "codigo": "02",
    "nombre": "Santa Ana"
  },
  {
    "codigo": "03",
    "nombre": "Sonsonate"
  },
  {
    "codigo": "04",
    "nombre": "Chalatenango"
  },
  {
    "codigo": "05",
    "nombre": "La Libertad"
  },
  {
    "codigo": "06",
    "nombre": "San Salvador"
  },
  {
    "codigo": "07",
    "nombre": "Cuscatlán"
  },
  {
    "codigo": "08",
    "nombre": "La Paz"
  },
  {
    "codigo": "09",
    "nombre": "Cabañas"
  },
  {
    "codigo": "10",
    "nombre": "San Vicente"
  },
  {
    "codigo": "11",
    "nombre": "Usulután"
  },
  {
    "codigo": "12",
    "nombre": "San Miguel"
  },
  {
    "codigo": "13",
    "nombre": "Morazán"
  },
  {
    "codigo": "14",
    "nombre": "La Unión"
  }
];

export const municipios: CatalogoConDepartamento[] = [
  {
    "codigo": "00",
    "nombre": "Otro (Para extranjeros)",
    "departamento": "01"
  },
  {
    "codigo": "13",
    "nombre": "AHUACHAPAN NORTE",
    "departamento": "01"
  },
  {
    "codigo": "14",
    "nombre": "AHUACHAPAN CENTRO",
    "departamento": "01"
  },
  {
    "codigo": "15",
    "nombre": "AHUACHAPAN SUR",
    "departamento": "01"
  },
  {
    "codigo": "14",
    "nombre": "SANTA ANA NORTE",
    "departamento": "02"
  },
  {
    "codigo": "15",
    "nombre": "SANTA ANA CENTRO",
    "departamento": "02"
  },
  {
    "codigo": "16",
    "nombre": "SANTA ANA ESTE",
    "departamento": "02"
  },
  {
    "codigo": "17",
    "nombre": "SANTA ANA OESTE",
    "departamento": "02"
  },
  {
    "codigo": "17",
    "nombre": "SONSONATE NORTE",
    "departamento": "03"
  },
  {
    "codigo": "18",
    "nombre": "SONSONATE CENTRO",
    "departamento": "03"
  },
  {
    "codigo": "19",
    "nombre": "SONSONATE ESTE",
    "departamento": "03"
  },
  {
    "codigo": "20",
    "nombre": "SONSONATE OESTE",
    "departamento": "03"
  },
  {
    "codigo": "34",
    "nombre": "CHALATENANGO NORTE",
    "departamento": "04"
  },
  {
    "codigo": "35",
    "nombre": "CHALATENANGO CENTRO",
    "departamento": "04"
  },
  {
    "codigo": "36",
    "nombre": "CHALATENANGO SUR",
    "departamento": "04"
  },
  {
    "codigo": "23",
    "nombre": "LA LIBERTAD NORTE",
    "departamento": "05"
  },
  {
    "codigo": "24",
    "nombre": "LA LIBERTAD CENTRO",
    "departamento": "05"
  },
  {
    "codigo": "25",
    "nombre": "LA LIBERTAD OESTE",
    "departamento": "05"
  },
  {
    "codigo": "26",
    "nombre": "LA LIBERTAD ESTE",
    "departamento": "05"
  },
  {
    "codigo": "27",
    "nombre": "LA LIBERTAD COSTA",
    "departamento": "05"
  },
  {
    "codigo": "28",
    "nombre": "LA LIBERTAD SUR",
    "departamento": "05"
  },
  {
    "codigo": "20",
    "nombre": "SAN SALVADOR NORTE",
    "departamento": "06"
  },
  {
    "codigo": "21",
    "nombre": "SAN SALVADOR OESTE",
    "departamento": "06"
  },
  {
    "codigo": "22",
    "nombre": "SAN SALVADOR ESTE",
    "departamento": "06"
  },
  {
    "codigo": "23",
    "nombre": "SAN SALVADOR CENTRO",
    "departamento": "06"
  },
  {
    "codigo": "24",
    "nombre": "SAN SALVADOR SUR",
    "departamento": "06"
  },
  {
    "codigo": "17",
    "nombre": "CUSCATLAN NORTE",
    "departamento": "07"
  },
  {
    "codigo": "18",
    "nombre": "CUSCATLAN SUR",
    "departamento": "07"
  },
  {
    "codigo": "23",
    "nombre": "LA PAZ OESTE",
    "departamento": "08"
  },
  {
    "codigo": "24",
    "nombre": "LA PAZ CENTRO",
    "departamento": "08"
  },
  {
    "codigo": "25",
    "nombre": "LA PAZ ESTE",
    "departamento": "08"
  },
  {
    "codigo": "10",
    "nombre": "CABAÑAS OESTE",
    "departamento": "09"
  },
  {
    "codigo": "11",
    "nombre": "CABAÑAS ESTE",
    "departamento": "09"
  },
  {
    "codigo": "14",
    "nombre": "SAN VICENTE NORTE",
    "departamento": "10"
  },
  {
    "codigo": "15",
    "nombre": "SAN VICENTE SUR",
    "departamento": "10"
  },
  {
    "codigo": "24",
    "nombre": "USULUTAN NORTE",
    "departamento": "11"
  },
  {
    "codigo": "25",
    "nombre": "USULUTAN ESTE",
    "departamento": "11"
  },
  {
    "codigo": "26",
    "nombre": "USULUTAN OESTE",
    "departamento": "11"
  },
  {
    "codigo": "21",
    "nombre": "SAN MIGUEL NORTE",
    "departamento": "12"
  },
  {
    "codigo": "22",
    "nombre": "SAN MIGUEL CENTRO",
    "departamento": "12"
  },
  {
    "codigo": "23",
    "nombre": "SAN MIGUEL OESTE",
    "departamento": "12"
  },
  {
    "codigo": "27",
    "nombre": "MORAZAN NORTE",
    "departamento": "13"
  },
  {
    "codigo": "28",
    "nombre": "MORAZAN SUR",
    "departamento": "13"
  },
  {
    "codigo": "19",
    "nombre": "LA UNION NORTE",
    "departamento": "14"
  },
  {
    "codigo": "20",
    "nombre": "LA UNION SUR",
    "departamento": "14"
  }
];

export const distritos: CatalogoConDepartamento[] = [
  {
    "codigo": "00",
    "nombre": "Otro (Para extranjeros)",
    "departamento": "00"
  },
  {
    "codigo": "01",
    "nombre": "AHUACHAPÁN",
    "departamento": "01"
  },
  {
    "codigo": "02",
    "nombre": "APANECA",
    "departamento": "01"
  },
  {
    "codigo": "03",
    "nombre": "ATIQUIZAYA",
    "departamento": "01"
  },
  {
    "codigo": "04",
    "nombre": "CONCEPCIÓN DE ATACO",
    "departamento": "01"
  },
  {
    "codigo": "05",
    "nombre": "EL REFUGIO",
    "departamento": "01"
  },
  {
    "codigo": "06",
    "nombre": "GUAYMANGO",
    "departamento": "01"
  },
  {
    "codigo": "07",
    "nombre": "JUJUTLA",
    "departamento": "01"
  },
  {
    "codigo": "08",
    "nombre": "SAN FRANCISCO MENÉNDEZ",
    "departamento": "01"
  },
  {
    "codigo": "09",
    "nombre": "SAN LORENZO",
    "departamento": "01"
  },
  {
    "codigo": "10",
    "nombre": "SAN PEDRO PUXTLA",
    "departamento": "01"
  },
  {
    "codigo": "11",
    "nombre": "TACUBA",
    "departamento": "01"
  },
  {
    "codigo": "12",
    "nombre": "TURÍN",
    "departamento": "01"
  },
  {
    "codigo": "01",
    "nombre": "CANDELARIA DE LA FRONTERA",
    "departamento": "02"
  },
  {
    "codigo": "02",
    "nombre": "COATEPEQUE",
    "departamento": "02"
  },
  {
    "codigo": "03",
    "nombre": "CHALCHUAPA",
    "departamento": "02"
  },
  {
    "codigo": "04",
    "nombre": "EL CONGO",
    "departamento": "02"
  },
  {
    "codigo": "05",
    "nombre": "EL PORVENIR",
    "departamento": "02"
  },
  {
    "codigo": "06",
    "nombre": "MASAHUAT",
    "departamento": "02"
  },
  {
    "codigo": "07",
    "nombre": "METAPÁN",
    "departamento": "02"
  },
  {
    "codigo": "08",
    "nombre": "SAN ANTONIO PAJONAL",
    "departamento": "02"
  },
  {
    "codigo": "09",
    "nombre": "SAN SEBASTIÁN SALITRILLO",
    "departamento": "02"
  },
  {
    "codigo": "10",
    "nombre": "SANTA ANA",
    "departamento": "02"
  },
  {
    "codigo": "11",
    "nombre": "STA ROSA GUACHI",
    "departamento": "02"
  },
  {
    "codigo": "12",
    "nombre": "STGO D LA FRONT",
    "departamento": "02"
  },
  {
    "codigo": "13",
    "nombre": "TEXISTEPEQUE",
    "departamento": "02"
  },
  {
    "codigo": "01",
    "nombre": "ACAJUTLA",
    "departamento": "03"
  },
  {
    "codigo": "02",
    "nombre": "ARMENIA",
    "departamento": "03"
  },
  {
    "codigo": "03",
    "nombre": "CALUCO",
    "departamento": "03"
  },
  {
    "codigo": "04",
    "nombre": "CUISNAHUAT",
    "departamento": "03"
  },
  {
    "codigo": "05",
    "nombre": "STA I ISHUATAN",
    "departamento": "03"
  },
  {
    "codigo": "06",
    "nombre": "IZALCO",
    "departamento": "03"
  },
  {
    "codigo": "07",
    "nombre": "JUAYÚA",
    "departamento": "03"
  },
  {
    "codigo": "08",
    "nombre": "NAHUIZALCO",
    "departamento": "03"
  },
  {
    "codigo": "09",
    "nombre": "NAHULINGO",
    "departamento": "03"
  },
  {
    "codigo": "10",
    "nombre": "SALCOATITÁN",
    "departamento": "03"
  },
  {
    "codigo": "11",
    "nombre": "SAN ANTONIO DEL MONTE",
    "departamento": "03"
  },
  {
    "codigo": "12",
    "nombre": "SAN JULIÁN",
    "departamento": "03"
  },
  {
    "codigo": "13",
    "nombre": "STA C MASAHUAT",
    "departamento": "03"
  },
  {
    "codigo": "14",
    "nombre": "SANTO DOMINGO GUZMÁN",
    "departamento": "03"
  },
  {
    "codigo": "15",
    "nombre": "SONSONATE",
    "departamento": "03"
  },
  {
    "codigo": "16",
    "nombre": "SONZACATE",
    "departamento": "03"
  },
  {
    "codigo": "01",
    "nombre": "AGUA CALIENTE",
    "departamento": "04"
  },
  {
    "codigo": "02",
    "nombre": "ARCATAO",
    "departamento": "04"
  },
  {
    "codigo": "03",
    "nombre": "AZACUALPA",
    "departamento": "04"
  },
  {
    "codigo": "04",
    "nombre": "CITALÁ",
    "departamento": "04"
  },
  {
    "codigo": "05",
    "nombre": "COMALAPA",
    "departamento": "04"
  },
  {
    "codigo": "06",
    "nombre": "CONCEPCIÓN QUEZALTEPEQUE",
    "departamento": "04"
  },
  {
    "codigo": "07",
    "nombre": "CHALATENANGO",
    "departamento": "04"
  },
  {
    "codigo": "08",
    "nombre": "DULCE NOM MARÍA",
    "departamento": "04"
  },
  {
    "codigo": "09",
    "nombre": "EL CARRIZAL",
    "departamento": "04"
  },
  {
    "codigo": "10",
    "nombre": "EL PARAÍSO",
    "departamento": "04"
  },
  {
    "codigo": "11",
    "nombre": "LA LAGUNA",
    "departamento": "04"
  },
  {
    "codigo": "12",
    "nombre": "LA PALMA",
    "departamento": "04"
  },
  {
    "codigo": "13",
    "nombre": "LA REINA",
    "departamento": "04"
  },
  {
    "codigo": "14",
    "nombre": "LAS VUELTAS",
    "departamento": "04"
  },
  {
    "codigo": "15",
    "nombre": "NOMBRE DE JESUS",
    "departamento": "04"
  },
  {
    "codigo": "16",
    "nombre": "NVA CONCEPCIÓN",
    "departamento": "04"
  },
  {
    "codigo": "17",
    "nombre": "NUEVA TRINIDAD",
    "departamento": "04"
  },
  {
    "codigo": "18",
    "nombre": "OJOS DE AGUA",
    "departamento": "04"
  },
  {
    "codigo": "19",
    "nombre": "POTONICO",
    "departamento": "04"
  },
  {
    "codigo": "20",
    "nombre": "SAN ANT LA CRUZ",
    "departamento": "04"
  },
  {
    "codigo": "21",
    "nombre": "SAN ANT RANCHOS",
    "departamento": "04"
  },
  {
    "codigo": "22",
    "nombre": "SAN FERNANDO",
    "departamento": "04"
  },
  {
    "codigo": "23",
    "nombre": "SAN FRANCISCO LEMPA",
    "departamento": "04"
  },
  {
    "codigo": "24",
    "nombre": "SAN FRANCISCO MORAZÁN",
    "departamento": "04"
  },
  {
    "codigo": "25",
    "nombre": "SAN IGNACIO",
    "departamento": "04"
  },
  {
    "codigo": "26",
    "nombre": "SAN I LABRADOR",
    "departamento": "04"
  },
  {
    "codigo": "27",
    "nombre": "SAN J CANCASQUE",
    "departamento": "04"
  },
  {
    "codigo": "28",
    "nombre": "SAN JOSE FLORES",
    "departamento": "04"
  },
  {
    "codigo": "29",
    "nombre": "SAN LUIS CARMEN",
    "departamento": "04"
  },
  {
    "codigo": "30",
    "nombre": "SN MIG MERCEDES",
    "departamento": "04"
  },
  {
    "codigo": "31",
    "nombre": "SAN RAFAEL",
    "departamento": "04"
  },
  {
    "codigo": "32",
    "nombre": "SANTA RITA",
    "departamento": "04"
  },
  {
    "codigo": "33",
    "nombre": "TEJUTLA",
    "departamento": "04"
  },
  {
    "codigo": "01",
    "nombre": "ANTGO CUSCATLÁN",
    "departamento": "05"
  },
  {
    "codigo": "02",
    "nombre": "CIUDAD ARCE",
    "departamento": "05"
  },
  {
    "codigo": "03",
    "nombre": "COLON",
    "departamento": "05"
  },
  {
    "codigo": "04",
    "nombre": "COMASAGUA",
    "departamento": "05"
  },
  {
    "codigo": "05",
    "nombre": "CHILTIUPAN",
    "departamento": "05"
  },
  {
    "codigo": "06",
    "nombre": "HUIZÚCAR",
    "departamento": "05"
  },
  {
    "codigo": "07",
    "nombre": "JAYAQUE",
    "departamento": "05"
  },
  {
    "codigo": "08",
    "nombre": "JICALAPA",
    "departamento": "05"
  },
  {
    "codigo": "09",
    "nombre": "LA LIBERTAD",
    "departamento": "05"
  },
  {
    "codigo": "10",
    "nombre": "NUEVO CUSCATLÁN",
    "departamento": "05"
  },
  {
    "codigo": "11",
    "nombre": "SANTA TECLA",
    "departamento": "05"
  },
  {
    "codigo": "12",
    "nombre": "QUEZALTEPEQUE",
    "departamento": "05"
  },
  {
    "codigo": "13",
    "nombre": "SACACOYO",
    "departamento": "05"
  },
  {
    "codigo": "14",
    "nombre": "SN J VILLANUEVA",
    "departamento": "05"
  },
  {
    "codigo": "15",
    "nombre": "SAN JUAN OPICO",
    "departamento": "05"
  },
  {
    "codigo": "16",
    "nombre": "SAN MATÍAS",
    "departamento": "05"
  },
  {
    "codigo": "17",
    "nombre": "SAN P TACACHICO",
    "departamento": "05"
  },
  {
    "codigo": "18",
    "nombre": "TAMANIQUE",
    "departamento": "05"
  },
  {
    "codigo": "19",
    "nombre": "TALNIQUE",
    "departamento": "05"
  },
  {
    "codigo": "20",
    "nombre": "TEOTEPEQUE",
    "departamento": "05"
  },
  {
    "codigo": "21",
    "nombre": "TEPECOYO",
    "departamento": "05"
  },
  {
    "codigo": "22",
    "nombre": "ZARAGOZA",
    "departamento": "05"
  },
  {
    "codigo": "01",
    "nombre": "AGUILARES",
    "departamento": "06"
  },
  {
    "codigo": "02",
    "nombre": "APOPA",
    "departamento": "06"
  },
  {
    "codigo": "03",
    "nombre": "AYUTUXTEPEQUE",
    "departamento": "06"
  },
  {
    "codigo": "04",
    "nombre": "CUSCATANCINGO",
    "departamento": "06"
  },
  {
    "codigo": "05",
    "nombre": "EL PAISNAL",
    "departamento": "06"
  },
  {
    "codigo": "06",
    "nombre": "GUAZAPA",
    "departamento": "06"
  },
  {
    "codigo": "07",
    "nombre": "ILOPANGO",
    "departamento": "06"
  },
  {
    "codigo": "08",
    "nombre": "MEJICANOS",
    "departamento": "06"
  },
  {
    "codigo": "09",
    "nombre": "NEJAPA",
    "departamento": "06"
  },
  {
    "codigo": "10",
    "nombre": "PANCHIMALCO",
    "departamento": "06"
  },
  {
    "codigo": "11",
    "nombre": "ROSARIO DE MORA",
    "departamento": "06"
  },
  {
    "codigo": "12",
    "nombre": "SAN MARCOS",
    "departamento": "06"
  },
  {
    "codigo": "13",
    "nombre": "SAN MARTIN",
    "departamento": "06"
  },
  {
    "codigo": "14",
    "nombre": "SAN SALVADOR",
    "departamento": "06"
  },
  {
    "codigo": "15",
    "nombre": "STG TEXACUANGOS",
    "departamento": "06"
  },
  {
    "codigo": "16",
    "nombre": "SANTO TOMAS",
    "departamento": "06"
  },
  {
    "codigo": "17",
    "nombre": "SOYAPANGO",
    "departamento": "06"
  },
  {
    "codigo": "18",
    "nombre": "TONACATEPEQUE",
    "departamento": "06"
  },
  {
    "codigo": "19",
    "nombre": "CIUDAD DELGADO",
    "departamento": "06"
  },
  {
    "codigo": "01",
    "nombre": "CANDELARIA",
    "departamento": "07"
  },
  {
    "codigo": "02",
    "nombre": "COJUTEPEQUE",
    "departamento": "07"
  },
  {
    "codigo": "03",
    "nombre": "EL CARMEN",
    "departamento": "07"
  },
  {
    "codigo": "04",
    "nombre": "EL ROSARIO",
    "departamento": "07"
  },
  {
    "codigo": "05",
    "nombre": "MONTE SAN JUAN",
    "departamento": "07"
  },
  {
    "codigo": "06",
    "nombre": "ORAT CONCEPCIÓN",
    "departamento": "07"
  },
  {
    "codigo": "07",
    "nombre": "SAN B PERULAPIA",
    "departamento": "07"
  },
  {
    "codigo": "08",
    "nombre": "SAN CRISTÓBAL",
    "departamento": "07"
  },
  {
    "codigo": "09",
    "nombre": "SAN J GUAYABAL",
    "departamento": "07"
  },
  {
    "codigo": "10",
    "nombre": "SAN P PERULAPÁN",
    "departamento": "07"
  },
  {
    "codigo": "11",
    "nombre": "SAN RAF CEDROS",
    "departamento": "07"
  },
  {
    "codigo": "12",
    "nombre": "SAN RAMON",
    "departamento": "07"
  },
  {
    "codigo": "13",
    "nombre": "STA C ANALQUITO",
    "departamento": "07"
  },
  {
    "codigo": "14",
    "nombre": "STA C MICHAPA",
    "departamento": "07"
  },
  {
    "codigo": "15",
    "nombre": "SUCHITOTO",
    "departamento": "07"
  },
  {
    "codigo": "16",
    "nombre": "TENANCINGO",
    "departamento": "07"
  },
  {
    "codigo": "01",
    "nombre": "CUYULTITÁN",
    "departamento": "08"
  },
  {
    "codigo": "02",
    "nombre": "EL ROSARIO",
    "departamento": "08"
  },
  {
    "codigo": "03",
    "nombre": "JERUSALÉN",
    "departamento": "08"
  },
  {
    "codigo": "04",
    "nombre": "MERCED LA CEIBA",
    "departamento": "08"
  },
  {
    "codigo": "05",
    "nombre": "OLOCUILTA",
    "departamento": "08"
  },
  {
    "codigo": "06",
    "nombre": "PARAÍSO OSORIO",
    "departamento": "08"
  },
  {
    "codigo": "07",
    "nombre": "SN ANT MASAHUAT",
    "departamento": "08"
  },
  {
    "codigo": "08",
    "nombre": "SAN EMIGDIO",
    "departamento": "08"
  },
  {
    "codigo": "09",
    "nombre": "SN FCO CHINAMEC",
    "departamento": "08"
  },
  {
    "codigo": "10",
    "nombre": "SAN J NONUALCO",
    "departamento": "08"
  },
  {
    "codigo": "11",
    "nombre": "SAN JUAN TALPA",
    "departamento": "08"
  },
  {
    "codigo": "12",
    "nombre": "SAN JUAN TEPEZONTES",
    "departamento": "08"
  },
  {
    "codigo": "13",
    "nombre": "SAN LUIS TALPA",
    "departamento": "08"
  },
  {
    "codigo": "14",
    "nombre": "SAN MIGUEL TEPEZONTES",
    "departamento": "08"
  },
  {
    "codigo": "15",
    "nombre": "SAN PEDRO MASAHUAT",
    "departamento": "08"
  },
  {
    "codigo": "16",
    "nombre": "SAN PEDRO NONUALCO",
    "departamento": "08"
  },
  {
    "codigo": "17",
    "nombre": "SAN R OBRAJUELO",
    "departamento": "08"
  },
  {
    "codigo": "18",
    "nombre": "STA MA OSTUMA",
    "departamento": "08"
  },
  {
    "codigo": "19",
    "nombre": "STGO NONUALCO",
    "departamento": "08"
  },
  {
    "codigo": "20",
    "nombre": "TAPALHUACA",
    "departamento": "08"
  },
  {
    "codigo": "21",
    "nombre": "ZACATECOLUCA",
    "departamento": "08"
  },
  {
    "codigo": "22",
    "nombre": "SN LUIS LA HERR",
    "departamento": "08"
  },
  {
    "codigo": "01",
    "nombre": "CINQUERA",
    "departamento": "09"
  },
  {
    "codigo": "02",
    "nombre": "GUACOTECTI",
    "departamento": "09"
  },
  {
    "codigo": "03",
    "nombre": "ILOBASCO",
    "departamento": "09"
  },
  {
    "codigo": "04",
    "nombre": "JUTIAPA",
    "departamento": "09"
  },
  {
    "codigo": "05",
    "nombre": "SAN ISIDRO",
    "departamento": "09"
  },
  {
    "codigo": "06",
    "nombre": "SENSUNTEPEQUE",
    "departamento": "09"
  },
  {
    "codigo": "07",
    "nombre": "TEJUTEPEQUE",
    "departamento": "09"
  },
  {
    "codigo": "08",
    "nombre": "VICTORIA",
    "departamento": "09"
  },
  {
    "codigo": "09",
    "nombre": "DOLORES",
    "departamento": "09"
  },
  {
    "codigo": "01",
    "nombre": "APASTEPEQUE",
    "departamento": "10"
  },
  {
    "codigo": "02",
    "nombre": "GUADALUPE",
    "departamento": "10"
  },
  {
    "codigo": "03",
    "nombre": "SAN CAY ISTEPEQ",
    "departamento": "10"
  },
  {
    "codigo": "04",
    "nombre": "SANTA CLARA",
    "departamento": "10"
  },
  {
    "codigo": "05",
    "nombre": "SANTO DOMINGO",
    "departamento": "10"
  },
  {
    "codigo": "06",
    "nombre": "SN EST CATARINA",
    "departamento": "10"
  },
  {
    "codigo": "07",
    "nombre": "SAN ILDEFONSO",
    "departamento": "10"
  },
  {
    "codigo": "08",
    "nombre": "SAN LORENZO",
    "departamento": "10"
  },
  {
    "codigo": "09",
    "nombre": "SAN SEBASTIÁN",
    "departamento": "10"
  },
  {
    "codigo": "10",
    "nombre": "SAN VICENTE",
    "departamento": "10"
  },
  {
    "codigo": "11",
    "nombre": "TECOLUCA",
    "departamento": "10"
  },
  {
    "codigo": "12",
    "nombre": "TEPETITÁN",
    "departamento": "10"
  },
  {
    "codigo": "13",
    "nombre": "VERAPAZ",
    "departamento": "10"
  },
  {
    "codigo": "01",
    "nombre": "ALEGRÍA",
    "departamento": "11"
  },
  {
    "codigo": "02",
    "nombre": "BERLÍN",
    "departamento": "11"
  },
  {
    "codigo": "03",
    "nombre": "CALIFORNIA",
    "departamento": "11"
  },
  {
    "codigo": "04",
    "nombre": "CONCEP BATRES",
    "departamento": "11"
  },
  {
    "codigo": "05",
    "nombre": "EL TRIUNFO",
    "departamento": "11"
  },
  {
    "codigo": "06",
    "nombre": "EREGUAYQUÍN",
    "departamento": "11"
  },
  {
    "codigo": "07",
    "nombre": "ESTANZUELAS",
    "departamento": "11"
  },
  {
    "codigo": "08",
    "nombre": "JIQUILISCO",
    "departamento": "11"
  },
  {
    "codigo": "09",
    "nombre": "JUCUAPA",
    "departamento": "11"
  },
  {
    "codigo": "10",
    "nombre": "JUCUARÁN",
    "departamento": "11"
  },
  {
    "codigo": "11",
    "nombre": "MERCEDES UMAÑA",
    "departamento": "11"
  },
  {
    "codigo": "12",
    "nombre": "NUEVA GRANADA",
    "departamento": "11"
  },
  {
    "codigo": "13",
    "nombre": "OZATLÁN",
    "departamento": "11"
  },
  {
    "codigo": "14",
    "nombre": "PTO EL TRIUNFO",
    "departamento": "11"
  },
  {
    "codigo": "15",
    "nombre": "SAN AGUSTÍN",
    "departamento": "11"
  },
  {
    "codigo": "16",
    "nombre": "SN BUENAVENTURA",
    "departamento": "11"
  },
  {
    "codigo": "17",
    "nombre": "SAN DIONISIO",
    "departamento": "11"
  },
  {
    "codigo": "18",
    "nombre": "SANTA ELENA",
    "departamento": "11"
  },
  {
    "codigo": "19",
    "nombre": "SAN FCO JAVIER",
    "departamento": "11"
  },
  {
    "codigo": "20",
    "nombre": "SANTA MARÍA",
    "departamento": "11"
  },
  {
    "codigo": "21",
    "nombre": "STGO DE MARÍA",
    "departamento": "11"
  },
  {
    "codigo": "22",
    "nombre": "TECAPÁN",
    "departamento": "11"
  },
  {
    "codigo": "23",
    "nombre": "USULUTÁN",
    "departamento": "11"
  },
  {
    "codigo": "01",
    "nombre": "CAROLINA",
    "departamento": "12"
  },
  {
    "codigo": "02",
    "nombre": "CIUDAD BARRIOS",
    "departamento": "12"
  },
  {
    "codigo": "03",
    "nombre": "COMACARÁN",
    "departamento": "12"
  },
  {
    "codigo": "04",
    "nombre": "CHAPELTIQUE",
    "departamento": "12"
  },
  {
    "codigo": "05",
    "nombre": "CHINAMECA",
    "departamento": "12"
  },
  {
    "codigo": "06",
    "nombre": "CHIRILAGUA",
    "departamento": "12"
  },
  {
    "codigo": "07",
    "nombre": "EL TRANSITO",
    "departamento": "12"
  },
  {
    "codigo": "08",
    "nombre": "LOLOTIQUE",
    "departamento": "12"
  },
  {
    "codigo": "09",
    "nombre": "MONCAGUA",
    "departamento": "12"
  },
  {
    "codigo": "10",
    "nombre": "NUEVA GUADALUPE",
    "departamento": "12"
  },
  {
    "codigo": "11",
    "nombre": "NVO EDÉN S JUAN",
    "departamento": "12"
  },
  {
    "codigo": "12",
    "nombre": "QUELEPA",
    "departamento": "12"
  },
  {
    "codigo": "13",
    "nombre": "SAN ANT D MOSCO",
    "departamento": "12"
  },
  {
    "codigo": "14",
    "nombre": "SAN GERARDO",
    "departamento": "12"
  },
  {
    "codigo": "15",
    "nombre": "SAN JORGE",
    "departamento": "12"
  },
  {
    "codigo": "16",
    "nombre": "SAN LUIS REINA",
    "departamento": "12"
  },
  {
    "codigo": "17",
    "nombre": "SAN MIGUEL",
    "departamento": "12"
  },
  {
    "codigo": "18",
    "nombre": "SAN RAF ORIENTE",
    "departamento": "12"
  },
  {
    "codigo": "19",
    "nombre": "SESORI",
    "departamento": "12"
  },
  {
    "codigo": "20",
    "nombre": "ULUAZAPA",
    "departamento": "12"
  },
  {
    "codigo": "01",
    "nombre": "ARAMBALA",
    "departamento": "13"
  },
  {
    "codigo": "02",
    "nombre": "CACAOPERA",
    "departamento": "13"
  },
  {
    "codigo": "03",
    "nombre": "CORINTO",
    "departamento": "13"
  },
  {
    "codigo": "04",
    "nombre": "CHILANGA",
    "departamento": "13"
  },
  {
    "codigo": "05",
    "nombre": "DELIC DE CONCEP",
    "departamento": "13"
  },
  {
    "codigo": "06",
    "nombre": "EL DIVISADERO",
    "departamento": "13"
  },
  {
    "codigo": "07",
    "nombre": "EL ROSARIO",
    "departamento": "13"
  },
  {
    "codigo": "08",
    "nombre": "GUALOCOCTI",
    "departamento": "13"
  },
  {
    "codigo": "09",
    "nombre": "GUATAJIAGUA",
    "departamento": "13"
  },
  {
    "codigo": "10",
    "nombre": "JOATECA",
    "departamento": "13"
  },
  {
    "codigo": "11",
    "nombre": "JOCOAITIQUE",
    "departamento": "13"
  },
  {
    "codigo": "12",
    "nombre": "JOCORO",
    "departamento": "13"
  },
  {
    "codigo": "13",
    "nombre": "LOLOTIQUILLO",
    "departamento": "13"
  },
  {
    "codigo": "14",
    "nombre": "MEANGUERA",
    "departamento": "13"
  },
  {
    "codigo": "15",
    "nombre": "OSICALA",
    "departamento": "13"
  },
  {
    "codigo": "16",
    "nombre": "PERQUÍN",
    "departamento": "13"
  },
  {
    "codigo": "17",
    "nombre": "SAN CARLOS",
    "departamento": "13"
  },
  {
    "codigo": "18",
    "nombre": "SAN FERNANDO",
    "departamento": "13"
  },
  {
    "codigo": "19",
    "nombre": "SAN FCO GOTERA",
    "departamento": "13"
  },
  {
    "codigo": "20",
    "nombre": "SAN ISIDRO",
    "departamento": "13"
  },
  {
    "codigo": "21",
    "nombre": "SAN SIMÓN",
    "departamento": "13"
  },
  {
    "codigo": "22",
    "nombre": "SENSEMBRA",
    "departamento": "13"
  },
  {
    "codigo": "23",
    "nombre": "SOCIEDAD",
    "departamento": "13"
  },
  {
    "codigo": "24",
    "nombre": "TOROLA",
    "departamento": "13"
  },
  {
    "codigo": "25",
    "nombre": "YAMABAL",
    "departamento": "13"
  },
  {
    "codigo": "26",
    "nombre": "YOLOAIQUÍN",
    "departamento": "13"
  },
  {
    "codigo": "01",
    "nombre": "ANAMOROS",
    "departamento": "14"
  },
  {
    "codigo": "02",
    "nombre": "BOLÍVAR",
    "departamento": "14"
  },
  {
    "codigo": "03",
    "nombre": "CONCEP DE OTE",
    "departamento": "14"
  },
  {
    "codigo": "04",
    "nombre": "CONCHAGUA",
    "departamento": "14"
  },
  {
    "codigo": "05",
    "nombre": "EL CARMEN",
    "departamento": "14"
  },
  {
    "codigo": "06",
    "nombre": "EL SAUCE",
    "departamento": "14"
  },
  {
    "codigo": "07",
    "nombre": "INTIPUCÁ",
    "departamento": "14"
  },
  {
    "codigo": "08",
    "nombre": "LA UNIÓN",
    "departamento": "14"
  },
  {
    "codigo": "09",
    "nombre": "LISLIQUE",
    "departamento": "14"
  },
  {
    "codigo": "10",
    "nombre": "MEANG DEL GOLFO",
    "departamento": "14"
  },
  {
    "codigo": "11",
    "nombre": "NUEVA ESPARTA",
    "departamento": "14"
  },
  {
    "codigo": "12",
    "nombre": "PASAQUINA",
    "departamento": "14"
  },
  {
    "codigo": "13",
    "nombre": "POLORÓS",
    "departamento": "14"
  },
  {
    "codigo": "14",
    "nombre": "SAN ALEJO",
    "departamento": "14"
  },
  {
    "codigo": "15",
    "nombre": "SAN JOSE",
    "departamento": "14"
  },
  {
    "codigo": "16",
    "nombre": "SANTA ROSA LIMA",
    "departamento": "14"
  },
  {
    "codigo": "17",
    "nombre": "YAYANTIQUE",
    "departamento": "14"
  },
  {
    "codigo": "18",
    "nombre": "YUCUAIQUÍN",
    "departamento": "14"
  }
];

export const unidadesMedida: CatalogoItem[] = [
  {
    "codigo": "1",
    "nombre": "metro"
  },
  {
    "codigo": "2",
    "nombre": "Yarda"
  },
  {
    "codigo": "6",
    "nombre": "milímetro"
  },
  {
    "codigo": "9",
    "nombre": "kilómetro cuadrado"
  },
  {
    "codigo": "10",
    "nombre": "Hectárea"
  },
  {
    "codigo": "13",
    "nombre": "metro cuadrado"
  },
  {
    "codigo": "15",
    "nombre": "Vara cuadrada"
  },
  {
    "codigo": "18",
    "nombre": "metro cúbico"
  },
  {
    "codigo": "20",
    "nombre": "Barril"
  },
  {
    "codigo": "22",
    "nombre": "Galón"
  },
  {
    "codigo": "23",
    "nombre": "Litro"
  },
  {
    "codigo": "24",
    "nombre": "Botella"
  },
  {
    "codigo": "26",
    "nombre": "Mililitro"
  },
  {
    "codigo": "30",
    "nombre": "Tonelada"
  },
  {
    "codigo": "32",
    "nombre": "Quintal"
  },
  {
    "codigo": "33",
    "nombre": "Arroba"
  },
  {
    "codigo": "34",
    "nombre": "Kilogramo"
  },
  {
    "codigo": "36",
    "nombre": "Libra"
  },
  {
    "codigo": "37",
    "nombre": "Onza troy"
  },
  {
    "codigo": "38",
    "nombre": "Onza"
  },
  {
    "codigo": "39",
    "nombre": "Gramo"
  },
  {
    "codigo": "40",
    "nombre": "Miligramo"
  },
  {
    "codigo": "42",
    "nombre": "Megawatt"
  },
  {
    "codigo": "43",
    "nombre": "Kilowatt"
  },
  {
    "codigo": "44",
    "nombre": "Watt"
  },
  {
    "codigo": "45",
    "nombre": "Megavoltio-amperio"
  },
  {
    "codigo": "46",
    "nombre": "Kilovoltio-amperio"
  },
  {
    "codigo": "47",
    "nombre": "Voltio-amperio"
  },
  {
    "codigo": "49",
    "nombre": "Gigawatt-hora"
  },
  {
    "codigo": "50",
    "nombre": "Megawatt-hora"
  },
  {
    "codigo": "51",
    "nombre": "Kilowatt-hora"
  },
  {
    "codigo": "52",
    "nombre": "Watt-hora"
  },
  {
    "codigo": "53",
    "nombre": "Kilovoltio"
  },
  {
    "codigo": "54",
    "nombre": "Voltio"
  },
  {
    "codigo": "55",
    "nombre": "Millar"
  },
  {
    "codigo": "56",
    "nombre": "Medio millar"
  },
  {
    "codigo": "57",
    "nombre": "Ciento"
  },
  {
    "codigo": "58",
    "nombre": "Docena"
  },
  {
    "codigo": "59",
    "nombre": "Unidad"
  },
  {
    "codigo": "99",
    "nombre": "Otra"
  }
];

export const tiposItem: CatalogoItem[] = [
  {
    "codigo": "1",
    "nombre": "Bienes"
  },
  {
    "codigo": "2",
    "nombre": "Servicios"
  },
  {
    "codigo": "3",
    "nombre": "Ambos (Bienes y Servicios, incluye los dos inherente a los Productos o servicios)"
  },
  {
    "codigo": "4",
    "nombre": "Otros tributos por ítem"
  }
];

export const condicionesOperacion: CatalogoItem[] = [
  {
    "codigo": "1",
    "nombre": "Contado"
  },
  {
    "codigo": "2",
    "nombre": "A crédito"
  },
  {
    "codigo": "3",
    "nombre": "Otro"
  }
];

export const tiposDocumento: CatalogoItem[] = [
  {
    "codigo": "01",
    "nombre": "Factura"
  },
  {
    "codigo": "03",
    "nombre": "Comprobante de crédito fiscal"
  },
  {
    "codigo": "04",
    "nombre": "Nota de remisión"
  },
  {
    "codigo": "05",
    "nombre": "Nota de crédito"
  },
  {
    "codigo": "06",
    "nombre": "Nota de débito"
  },
  {
    "codigo": "07",
    "nombre": "Comprobante de retención"
  },
  {
    "codigo": "08",
    "nombre": "Comprobante de liquidación"
  },
  {
    "codigo": "09",
    "nombre": "Documento contable de liquidación"
  },
  {
    "codigo": "11",
    "nombre": "Facturas de exportación"
  },
  {
    "codigo": "14",
    "nombre": "Factura de sujeto excluido"
  },
  {
    "codigo": "15",
    "nombre": "Comprobante de donación"
  },
  {
    "codigo": "17",
    "nombre": "Evento de Operaciones Especiales"
  },
  {
    "codigo": "18",
    "nombre": "Evento de Retorno"
  }
];

export const tributos: CatalogoItem[] = [
  {
    "codigo": "20",
    "nombre": "Impuesto al Valor Agregado 13%"
  },
  {
    "codigo": "C3",
    "nombre": "Impuesto al Valor Agregado (exportaciones) 0%"
  },
  {
    "codigo": "59",
    "nombre": "Turismo: por alojamiento (5%)"
  },
  {
    "codigo": "71",
    "nombre": "Turismo: salida del país por vía aérea $7.00"
  },
  {
    "codigo": "D1",
    "nombre": "FOVIAL ($0.20 Ctvs. por galón)"
  },
  {
    "codigo": "C8",
    "nombre": "COTRANS ($0.10 Ctvs. por galón)"
  },
  {
    "codigo": "D5",
    "nombre": "Otras tasas casos especiales"
  },
  {
    "codigo": "D4",
    "nombre": "Otros impuestos casos especiales"
  },
  {
    "codigo": "A8",
    "nombre": "Impuesto Especial al Combustible (0%, 0.5%, 1%)"
  },
  {
    "codigo": "57",
    "nombre": "Impuesto industria de Cemento"
  },
  {
    "codigo": "90",
    "nombre": "Impuesto especial a la primera matrícula"
  },
  {
    "codigo": "D4",
    "nombre": "Otros impuestos casos especiales"
  },
  {
    "codigo": "D5",
    "nombre": "Otras tasas casos especiales"
  },
  {
    "codigo": "A6",
    "nombre": "Impuesto ad-valorem, armas de fuego, municiones explosivas y artículos similares"
  },
  {
    "codigo": "C5",
    "nombre": "Impuesto ad-valorem por diferencial de precios de bebidas alcohólicas (8%)"
  },
  {
    "codigo": "C6",
    "nombre": "Impuesto ad-valorem por diferencial de precios al tabaco cigarrillos (39%)"
  },
  {
    "codigo": "C7",
    "nombre": "Impuesto ad-valorem por diferencial de precios al tabaco cigarrillos (100%)"
  },
  {
    "codigo": "19",
    "nombre": "Fabricante de Bebidas Gaseosas, Isotónicas, Deportivas, Fortificantes, Energizante o Estimulante"
  },
  {
    "codigo": "28",
    "nombre": "Importador de Bebidas Gaseosas, Isotónicas, Deportivas, Fortificantes, Energizante o Estimulante"
  },
  {
    "codigo": "31",
    "nombre": "Detallistas o Expendederos de Bebidas Alcohólicas"
  },
  {
    "codigo": "32",
    "nombre": "Fabricante de Cerveza"
  },
  {
    "codigo": "33",
    "nombre": "Importador de Cerveza"
  },
  {
    "codigo": "34",
    "nombre": "Fabricante de Productos de Tabaco"
  },
  {
    "codigo": "35",
    "nombre": "Importador de Productos de Tabaco"
  },
  {
    "codigo": "36",
    "nombre": "Fabricante de Armas de Fuego, Municiones y Artículos Similares"
  },
  {
    "codigo": "37",
    "nombre": "Importador de Arma de Fuego, Munición y Artículos Similares"
  },
  {
    "codigo": "38",
    "nombre": "Fabricante de Explosivos"
  },
  {
    "codigo": "39",
    "nombre": "Importador de Explosivos"
  },
  {
    "codigo": "42",
    "nombre": "Fabricante de Productos Pirotécnicos"
  },
  {
    "codigo": "43",
    "nombre": "Importador de Productos Pirotécnicos"
  },
  {
    "codigo": "44",
    "nombre": "Productor de Tabaco"
  },
  {
    "codigo": "50",
    "nombre": "Distribuidor de Bebidas Gaseosas, Isotónicas, Deportivas, Fortificantes, Energizantes o Estimulantes"
  },
  {
    "codigo": "51",
    "nombre": "Bebidas Alcohólicas"
  },
  {
    "codigo": "52",
    "nombre": "Cerveza"
  },
  {
    "codigo": "53",
    "nombre": "Productos del Tabaco"
  },
  {
    "codigo": "54",
    "nombre": "Bebidas Carbonatadas o Gaseosas Simples o Endulzadas"
  },
  {
    "codigo": "55",
    "nombre": "Otros Específicos"
  },
  {
    "codigo": "58",
    "nombre": "Alcohol"
  },
  {
    "codigo": "77",
    "nombre": "Importador de Jugos, Néctares, Bebidas con Jugo y Refrescos"
  },
  {
    "codigo": "78",
    "nombre": "Distribuidor de Jugos, Néctares, Bebidas con Jugo y Refrescos"
  },
  {
    "codigo": "79",
    "nombre": "Sobre Llamadas Telefónicas Provenientes del Exterior"
  },
  {
    "codigo": "85",
    "nombre": "Detallista de Jugos, Néctares, Bebidas con Jugo y Refrescos"
  },
  {
    "codigo": "86",
    "nombre": "Fabricante de Preparaciones Concentradas o en Polvo para la Elaboración de Bebidas"
  },
  {
    "codigo": "91",
    "nombre": "Fabricante de Jugos, Néctares, Bebidas con Jugo y Refrescos"
  },
  {
    "codigo": "92",
    "nombre": "Importador de Preparaciones Concentradas o en Polvo para la Elaboración de Bebidas"
  },
  {
    "codigo": "A1",
    "nombre": "Específicos y Ad-Valorem"
  },
  {
    "codigo": "A5",
    "nombre": "Bebidas Gaseosas, Isotónicas, Deportivas, Fortificantes, Energizantes o Estimulantes"
  },
  {
    "codigo": "A7",
    "nombre": "Alcohol Etílico"
  },
  {
    "codigo": "A9",
    "nombre": "Sacos Sintéticos"
  }
];

export const tiposDocumentoIdentificacion: CatalogoItem[] = [
  {
    "codigo": "36",
    "nombre": "NIT"
  },
  {
    "codigo": "13",
    "nombre": "DUI"
  },
  {
    "codigo": "37",
    "nombre": "Otro"
  },
  {
    "codigo": "03",
    "nombre": "Pasaporte"
  },
  {
    "codigo": "02",
    "nombre": "Carnet de Residente"
  }
];

export const tiposEstablecimiento: CatalogoItem[] = [
  {
    "codigo": "01",
    "nombre": "Sucursal"
  },
  {
    "codigo": "02",
    "nombre": "Casa Matriz"
  },
  {
    "codigo": "04",
    "nombre": "Bodega"
  },
  {
    "codigo": "07",
    "nombre": "Patio"
  }
];

export const formasPago: CatalogoItem[] = [
  {
    "codigo": "01",
    "nombre": "Billetes y monedas"
  },
  {
    "codigo": "02",
    "nombre": "Tarjeta Débito"
  },
  {
    "codigo": "03",
    "nombre": "Tarjeta Crédito"
  },
  {
    "codigo": "04",
    "nombre": "Cheque"
  },
  {
    "codigo": "05",
    "nombre": "Transferencia-Depósito Bancario"
  },
  {
    "codigo": "08",
    "nombre": "Dinero electrónico"
  },
  {
    "codigo": "09",
    "nombre": "Monedero electrónico"
  },
  {
    "codigo": "11",
    "nombre": "Bitcoin"
  },
  {
    "codigo": "12",
    "nombre": "Otras Criptomonedas"
  },
  {
    "codigo": "13",
    "nombre": "Cuentas por pagar del receptor"
  },
  {
    "codigo": "14",
    "nombre": "Giro bancario"
  },
  {
    "codigo": "99",
    "nombre": "Otros (se debe indicar el medio de pago)"
  }
];
