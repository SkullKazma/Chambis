const { REST, Routes } = require('discord.js');
const { clientId, guildId, token } = require('./config.json');

const commands = [
  {
    name: 'setup-channels',
    description: 'Set up selectable channels for story uploads',
  },
  {
    name: 'list-channels',
    description: 'List all selectable channels for story uploads',
  },
  {
    name: 'upload-story',
    description: 'Upload a story to a selectable channel',
    options: [
      {
        name: 'channel',
        type: 7, // CHANNEL type
        description: 'The channel to upload the story to',
        required: true,
        channel_types: [0] // Text channels only
      },
      {
        name: 'title',
        type: 3, // STRING type
        description: 'The title of your story',
        required: false,
      },
      {
        name: 'content',
        type: 3, // STRING type
        description: 'The content of your story',
        required: false,
      },
      {
        name: 'attachment',
        type: 11, // ATTACHMENT type
        description: 'A .docx or .pdf file to upload as a story',
        required: false,
      },
    ],
  },
];

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
  try {
    console.log('Started refreshing application (/) commands.');

    const data = await rest.put(
      Routes.applicationGuildCommands(clientId, guildId),
      { body: commands },
    );

    console.log(`Successfully reloaded ${data.length} application (/) commands.`);
  } catch (error) {
    console.error(error);
  }
})();