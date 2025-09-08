# 📖 Sistema de Condolencias Autopublish (TypeScript + SQLite + Baileys)

Este proyecto permite recibir mensajes de WhatsApp enviados por familiares y amigos durante un servicio funerario, y mostrarlos automáticamente en pantallas/TVs asociadas a cada sala de velatorio.

👉 Usa [Baileys](https://github.com/WhiskeySockets/Baileys) (no oficial, emula WhatsApp Web), **Express API** y **SQLite**.  
👉 Los TVs (que ya cargan páginas de WordPress con MetaSlider) solo necesitan un iframe con el widget de este sistema.

---

## 🚦 Flujo general

1. En cada sala hay un **código** (ej: `#S02`).  
2. Los visitantes envían un WhatsApp al número de la funeraria con su mensaje + código.  
   Ej: `#S02 Fuerza y un abrazo grande a toda la familia.`  
3. El **worker Baileys** escucha, guarda en la DB y marca como **aprobado**.  
4. El **API Express** expone `/api/feed?sala=S02` con los mensajes aprobados.  
5. El **widget** (iframe) consulta este feed y refresca cada 10s.  
6. El mensaje aparece en el TV de la sala correspondiente.

---

## ⚙️ Instalación

### Requisitos
- Node.js 18+  
- SQLite (ya viene con el paquete `better-sqlite3`)  
- Un número de WhatsApp **dedicado**

### Instalación
```bash
git clone TU_REPO_URL condolencias
cd condolencias
npm install
