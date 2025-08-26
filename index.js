const { Client, GatewayIntentBits, Events, Collection, EmbedBuilder } = require('discord.js');
const { token } = require('./config.json');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');
const fs = require('fs').promises;

// Create a new client instance
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ]
});

// Store selectable channels (in-memory storage)
const selectableChannels = new Collection();

// When the client is ready, run this code (only once)
client.once(Events.ClientReady, () => {
  console.log('Ready! Logged in as', client.user.tag);
});

// Handle errors
client.on('error', error => {
  console.error('Discord client error:', error);
});

// Function to extract text from DOCX files
async function extractDocxText(attachment) {
  try {
    // Download the file
    const response = await fetch(attachment.url);
    const arrayBuffer = await response.arrayBuffer();
    
    // Convert to buffer
    const buffer = Buffer.from(arrayBuffer);
    
    // Extract text
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (error) {
    console.error('Error extracting DOCX text:', error);
    throw new Error('No se pudo extraer texto del archivo DOCX');
  }
}

// Function to extract text from PDF files
async function extractPdfText(attachment) {
  try {
    // Download the file
    const response = await fetch(attachment.url);
    const arrayBuffer = await response.arrayBuffer();
    
    // Convert to buffer
    const buffer = Buffer.from(arrayBuffer);
    
    // Extract text
    const data = await pdfParse(buffer);
    return data.text;
  } catch (error) {
    console.error('Error extracting PDF text:', error);
    throw new Error('No se pudo extraer texto del archivo PDF');
  }
}

// Function to split long text into chunks
function splitTextIntoChunks(text, maxLength = 4000) {
  const chunks = [];
  let currentChunk = '';
  
  // Split text into paragraphs
  const paragraphs = text.split('\n');
  
  for (const paragraph of paragraphs) {
    // If adding this paragraph would exceed the limit, save current chunk and start new one
    if (currentChunk.length + paragraph.length + 1 > maxLength) {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      currentChunk = paragraph;
    } else {
      // Add paragraph to current chunk
      if (currentChunk) {
        currentChunk += '\n' + paragraph;
      } else {
        currentChunk = paragraph;
      }
    }
  }
  
  // Add the last chunk if it exists
  if (currentChunk) {
    chunks.push(currentChunk);
  }
  
  return chunks;
}

// Command handler
client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isChatInputCommand()) return;

    const { commandName } = interaction;

    // Check if interaction is in a guild
    if (!interaction.guild) {
      return await interaction.reply({
        content: 'Este bot solo se puede usar en servidores.',
        ephemeral: true
      });
    }

    if (commandName === 'setup-channels') {
      // Check permissions
      if (!interaction.member.permissions.has('ManageChannels')) {
        return await interaction.reply({
          content: 'Necesitas el permiso "Gestionar Canales" para usar este comando.',
          ephemeral: true
        });
      }

      // Get all text channels in the guild
      const channels = interaction.guild.channels.cache.filter(channel =>
        channel.type === 0 && // Text channels
        channel.viewable // Only channels the bot can view
      );

      // Store channels for this guild
      selectableChannels.set(interaction.guildId, channels);

      const channelList = channels.map(channel => `<#${channel.id}>`).join('\n');
      
      const embed = new EmbedBuilder()
        .setTitle('Configuración de Canales de Historias')
        .setDescription(`Canales seleccionables para historias:\n${channelList || 'No se encontraron canales de texto'}`)
        .setColor(0x0099FF)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }
    else if (commandName === 'upload-story') {
      const channelOption = interaction.options.getChannel('channel');
      const title = interaction.options.getString('title');
      const content = interaction.options.getString('content');
      const attachment = interaction.options.getAttachment('attachment');

      // Validate that either content or attachment is provided
      if (!content && !attachment) {
        return await interaction.reply({
          content: 'Debes proporcionar contenido o adjuntar un archivo.',
          ephemeral: true
        });
      }

      // Validate content length if provided
      if (content && content.length > 4000) {
        return await interaction.reply({
          content: 'El contenido de la historia es demasiado largo. Por favor, manténgalo por debajo de 4000 caracteres.',
          ephemeral: true
        });
      }

      // Check if channel is in selectable channels
      const guildChannels = selectableChannels.get(interaction.guildId);
      if (!guildChannels || !guildChannels.has(channelOption.id)) {
        return await interaction.reply({
          content: 'Ese canal no está en la lista de canales seleccionables. Por favor, usa /setup-channels primero.',
          ephemeral: true
        });
      }

      // Check if bot has permission to send messages in the target channel
      const targetChannel = interaction.guild.channels.cache.get(channelOption.id);
      if (!targetChannel) {
        return await interaction.reply({
          content: 'No se pudo encontrar el canal seleccionado.',
          ephemeral: true
        });
      }

      if (!targetChannel.viewable || !targetChannel.permissionsFor(interaction.guild.members.me).has('SendMessages')) {
        return await interaction.reply({
          content: 'No tengo permiso para enviar mensajes en ese canal.',
          ephemeral: true
        });
      }

      let storyContent = content || '';
      
      // Handle file attachment if provided
      if (attachment) {
        // Check file type
        if (!attachment.contentType ||
            (!attachment.contentType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document') &&
             !attachment.contentType.includes('application/pdf'))) {
          return await interaction.reply({
            content: 'Solo se permiten archivos .docx y .pdf.',
            ephemeral: true
          });
        }

        // Check file size (max 8MB)
        if (attachment.size > 8 * 1024 * 1024) {
          return await interaction.reply({
            content: 'El archivo es demasiado grande. El tamaño máximo es 8MB.',
            ephemeral: true
          });
        }

        try {
          // Extract text based on file type
          if (attachment.contentType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document')) {
            const extractedText = await extractDocxText(attachment);
            storyContent = storyContent ? storyContent + '\n\n' + extractedText : extractedText;
          } else if (attachment.contentType.includes('application/pdf')) {
            const extractedText = await extractPdfText(attachment);
            storyContent = storyContent ? storyContent + '\n\n' + extractedText : extractedText;
          }
        } catch (error) {
          return await interaction.reply({
            content: `Error al procesar el archivo: ${error.message}`,
            ephemeral: true
          });
        }
      }

      // Split content into chunks if too long
      const chunks = splitTextIntoChunks(storyContent);
      
      try {
        // Send story to selected channel
        if (chunks.length > 1) {
          // Send multiple messages for long content
          for (let i = 0; i < chunks.length; i++) {
            const storyEmbed = new EmbedBuilder()
              .setTitle(i === 0 ? (title || 'Historia sin título') : `Historia (parte ${i + 1})`)
              .setDescription(chunks[i])
              .setColor(0x00FF00)
              .setAuthor({
                name: interaction.user.username,
                iconURL: interaction.user.displayAvatarURL()
              })
              .setTimestamp();
            
            if (i === 0) {
              // Add footer to first message
              storyEmbed.setFooter({ text: `Parte 1 de ${chunks.length}` });
            } else {
              // Add footer to subsequent messages
              storyEmbed.setFooter({ text: `Parte ${i + 1} de ${chunks.length}` });
            }
            
            await targetChannel.send({ embeds: [storyEmbed] });
          }
        } else {
          // Send single message for short content
          const storyEmbed = new EmbedBuilder()
            .setTitle(title || 'Historia sin título')
            .setDescription(storyContent)
            .setColor(0x00FF00)
            .setAuthor({
              name: interaction.user.username,
              iconURL: interaction.user.displayAvatarURL()
            })
            .setTimestamp();
          
          await targetChannel.send({ embeds: [storyEmbed] });
        }
        
        // Confirm to user
        await interaction.reply({
          content: `Historia subida exitosamente a <#${channelOption.id}>!`,
          ephemeral: true
        });
      } catch (error) {
        console.error('Error sending story:', error);
        await interaction.reply({
          content: 'Hubo un error al subir tu historia. Por favor, asegúrate de que tengo permiso para enviar mensajes en ese canal.',
          ephemeral: true
        });
      }
    }
    else if (commandName === 'list-channels') {
      const guildChannels = selectableChannels.get(interaction.guildId);
      
      if (!guildChannels || guildChannels.size === 0) {
        return await interaction.reply({
          content: 'Aún no se han configurado canales. Por favor, usa /setup-channels primero.',
          ephemeral: true
        });
      }

      const channelList = guildChannels.map(channel => `<#${channel.id}>`).join('\n');
      
      const embed = new EmbedBuilder()
        .setTitle('Canales Seleccionables para Historias')
        .setDescription(channelList)
        .setColor(0x0099FF)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }
  } catch (error) {
    console.error('Error handling interaction:', error);
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: '¡Hubo un error al ejecutar este comando!',
        ephemeral: true
      });
    } else {
      await interaction.reply({
        content: '¡Hubo un error al ejecutar este comando!',
        ephemeral: true
      });
    }
  }
});

// Handle guild leave to clean up stored channels
client.on(Events.GuildDelete, guild => {
  selectableChannels.delete(guild.id);
});

// Login to Discord with your client's token
client.login(token);