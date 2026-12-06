// Owner-supplied demonstration images, reviewed 2026-10-06. Lossless conversion; no blur.
export const productMedia = [
  {
    "id": "informes",
    "title": "Informes de gestión",
    "caption": "Indicadores y análisis para leer la actividad del negocio.",
    "src": "/media/transgest/informes.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "790d3f2c2f8a92517527740a3213e9aa6d092d2cd9d69dda00b80ea34271a4ff",
    "sourceSha256": "70447dd3a0d5ba9a283ce67a983aba288b95f5b363484e170f4aa1ce681b74da"
  },
  {
    "id": "finanzas",
    "title": "Gestión financiera",
    "caption": "Facturación, cobros, pagos y tesorería conectados.",
    "src": "/media/transgest/finanzas.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "979399198a4833bcd5b6957e84b53680bd0028db1cc6508eae7c3f7bd3a75829",
    "sourceSha256": "3091fe32ddec33bcdf91cd83e36e6f2879653ed723257794691f856527389d72"
  },
  {
    "id": "mesa-nueva",
    "title": "Mesa de tráfico",
    "caption": "Planificación de vehículos, conductores y servicios.",
    "src": "/media/transgest/mesa-nueva.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "011a808bc92566aec3448a341f3fd6676a8d04eb8f06069a1ea59a22c8e16791",
    "sourceSha256": "60459dc5391d3eb1337d292fae203eef094bbae9d7cf207bcc2c4542d974bcb6"
  },
  {
    "id": "pedidos",
    "title": "Pedidos y tráfico",
    "caption": "Pedidos, estados e incidencias sobre una misma operativa.",
    "src": "/media/transgest/pedidos.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "852ea6f58352d4c67847a5d8cdeccb4727644f3389fcd17089940c2b581f69ee",
    "sourceSha256": "3951d511e48db7b07bcbc99758ea4f5be036f2a1361a1fa56ba1e473732dd4a4"
  },
  {
    "id": "dashboard",
    "title": "Dashboard",
    "caption": "Actividad, vencimientos y control operativo en una vista.",
    "src": "/media/transgest/dashboard.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "b7a313016a7fd0c72a75f13bca900d7d3775f54dc111e8a90b0ed1c7f067f50e",
    "sourceSha256": "2b46262402c4089d1e290fcfc76aec04d9bbb4e3cbd765b45ceddf885eef512a"
  },
  {
    "id": "planner-stock",
    "title": "Almacén y stock",
    "caption": "Referencias, ubicaciones, reservas y preparación de mercancía.",
    "src": "/media/transgest/planner-stock.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "0d876ebadec04495fe3519a353f0f14e9ff584dd9dd72d3cf2c59b5afa84cf8a",
    "sourceSha256": "34b079f4851f243c97dcdef2c7ab242a24731cfc724f96e785cd0dea9d4505e2"
  },
  {
    "id": "planner-cargas",
    "title": "Planificación de cargas",
    "caption": "Muelles, franjas horarias y cargas pendientes.",
    "src": "/media/transgest/planner-cargas.webp",
    "width": 1448,
    "height": 1086,
    "sha256": "8ba7fd754d477e994fc5d5047a470abaa668ad7bbcfe2ddefb41343e621c2428",
    "sourceSha256": "3b876be0bdcb5bd51059e017d6131da7cf544a985e245fb5e26bbf153429b01f"
  },
  {
    "id": "deca-demo",
    "title": "DeCA de demostración",
    "caption": "Documento de demostración TransGest con identificadores ficticios.",
    "src": "/media/transgest/deca-demo.webp",
    "width": 1149,
    "height": 1368,
    "sha256": "497791f065313fd4df433cdc39d77a7f2aaf42aba6a9f5766728d2d2a8449c65",
    "sourceSha256": "63ed3a681fbb9034025fdec1326a46762d6633ea9462c0cef0ebe0a9715a73a1"
  }
];
export const productScreens = productMedia.filter(item => !item.id.startsWith('planner-') && item.id !== 'deca-demo');
