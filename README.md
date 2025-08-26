# Bot de Historias de Discord

Un bot de Discord que permite a los usuarios subir historias a canales seleccionables.

## Características

- Configurar canales seleccionables para subir historias
- Subir historias con títulos y contenido a canales específicos
- Listar todos los canales seleccionables
- Subir archivos .docx y .pdf como historias

## Configuración

1. Clona este repositorio
2. Instala las dependencias:
   ```
   npm install
   ```

3. Crea una aplicación de bot de Discord en https://discord.com/developers/applications
4. Copia tu token de bot, ID de cliente y ID de servidor a `config.json`
5. Despliega los comandos de barra:
   ```
   npm run deploy
   ```

6. Inicia el bot:
   ```
   npm start
   ```

## Configuración

Crea un archivo `config.json` con la siguiente estructura:

```json
{
  "token": "TU_TOKEN_DE_BOT_AQUÍ",
  "clientId": "TU_ID_DE_CLIENTE_AQUÍ",
  "guildId": "TU_ID_DE_SERVIDOR_AQUÍ"
}
```

## Uso

### Comandos

- `/setup-channels` - Configurar canales seleccionables para subir historias
- `/list-channels` - Listar todos los canales seleccionables para subir historias
- `/upload-story` - Subir una historia a un canal seleccionable

### Subir Historias

1. Usa `/setup-channels` para inicializar los canales seleccionables
2. Usa `/list-channels` para ver qué canales están disponibles
3. Usa `/upload-story` con los siguientes parámetros:
   - `channel`: El canal al que subir la historia (debe estar en la lista seleccionable)
   - `title`: El título de tu historia (opcional)
   - `content`: El contenido de tu historia (opcional si adjuntas un archivo)
   - `attachment`: Un archivo .docx o .pdf para adjuntar como historia (opcional si proporcionas contenido)

### Subir Archivos

Puedes subir archivos .docx o .pdf como historias. El bot extraerá el texto del archivo y lo publicará como una historia. Si el archivo es muy largo, se dividirá en múltiples mensajes.

## Requisitos

- Node.js v16.6.0 o superior
- Token de bot de Discord
- Acceso a un servidor de Discord donde tengas permisos de administrador

## Dependencias

- discord.js v14.x
- mammoth (para leer archivos .docx)
- pdf-parse (para leer archivos .pdf)