# USA Vibes — E-commerce & Gestión de Inventario con IA (EE. UU. → Ecuador)

Sistema full-stack en **TypeScript (Next.js App Router + Tailwind CSS + Prisma)** diseñado **mobile-first (PWA)** para el ciclo completo de **USA Vibes**:

1. **Captura en Tienda (EE. UU.):** Foto desde celular + grabación de voz en vivo (editable en pantalla antes de pulsar *Aceptar y Rellenar*) con precio de compra y precio de venta en USD.
2. **IA (Groq Whisper + Llama) & Campanita Anti-Duplicados:** Transcribe el audio (`whisper-large-v3-turbo`) y estructura los atributos (`llama-3.3-70b-versatile`). Detecta similitud únicamente sobre **stock activo (`> 0`)** y envía la alerta a la **campanita (`🔔`)** para sumar stock o crear un artículo nuevo.
3. **SKU y Etiquetado QR + Alerta Stock Bajo (`Stock = 1`):** Genera código SKU único + QR listo para sticker térmico o planilla A4. Cuando una prenda activa llega a `stock = 1`, su estado **Activo** se marca en **rojo**, aparece en la columna **Alerta Stock** y notifica automáticamente en la **campanita (`🔔`)**.
4. **Estudio IA & Redes (Fondo Crema `#F5EFE6` predeterminado):** Recorta el fondo de tienda con IA (`@imgly/background-removal` gratis en navegador, con soporte opcional para **Photoroom API** o **Gemini Image**), aplica el fondo crema uniforme de **USA Vibes** y exporta el post 4:5 (1080×1350) listo para Instagram/WhatsApp.
5. **Tienda Online Pública + POS Ecuador + Métricas y Roles:**
   - **Roles separados:** `Admin` (acceso total con costos y márgenes) y `Almacén` (inventario, QR, Estudio IA y POS sin ver costos ni utilidades).
   - **Idiomas y Tema:** Selector **ES | EN** y **Modo Claro (predeterminado) / Modo Oscuro**.
   - **Auto-archivado (`Stock = 0`):** Conserva el historial completo en métricas sin generar falsos duplicados.

---

## Instalación Local

```bash
npm install
cp .env.example .env
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

- **Tienda Online:** `http://localhost:3000`
- **Panel Operativo IA:** `http://localhost:3000/admin`
  - **Admin (Dueño):** `admin@usavibes.com` / `admin123`
  - **Almacén:** `almacen@usavibes.com` / `almacen123`

---

## Despliegue en Servidor Linux (`/var/www/usavibe`)

```bash
cd /var/www/usavibe
git clone https://github.com/Magicflow-Technologies/Usa-Vibes.git .
cp .env.example .env
# Editar .env con GROQ_API_KEY, AUTH_SECRET y contraseñas de producción
npm ci
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run build
pm2 start npm --name "usavibes" -- start
pm2 save
```

> **Importante para celulares:** Configura **Nginx + HTTPS (Let's Encrypt/Certbot)** apuntando al puerto `3000` para que el micrófono y la cámara funcionen en iPhone y Android.
