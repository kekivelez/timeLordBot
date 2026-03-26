import { Client, GatewayIntentBits } from 'discord.js';
import dotenv from 'dotenv';
import { parseTimesFromMessage } from './timeParser.js';

dotenv.config();

// Parse allowed channel IDs from environment
const allowedChannelIds = process.env.CHANNEL_IDS?.split(',').map(id => id.trim()).filter(Boolean) || [];

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once('ready', () => {
  console.log(`✅ TimeLord Bot is online as ${client.user.tag}`);
  
  if (allowedChannelIds.length > 0) {
    console.log(`👀 Monitoring ${allowedChannelIds.length} specific channel(s):`);
    allowedChannelIds.forEach(channelId => {
      const channel = client.channels.cache.get(channelId);
      if (channel) {
        console.log(`   - #${channel.name} (${channelId})`);
      } else {
        console.log(`   - ${channelId} (channel not in cache yet)`);
      }
    });
  } else {
    console.log(`👀 Monitoring ALL channels for time mentions...`);
  }
});

client.on('messageCreate', async (message) => {
  // Skip messages from the bot itself
  if (message.author.id === client.user.id) {
    return;
  }

  // Skip messages from other bots (optional, but good practice)
  if (message.author.bot) {
    return;
  }

  // Filter by channel if CHANNEL_IDS is configured
  if (allowedChannelIds.length > 0 && !allowedChannelIds.includes(message.channel.id)) {
    return;
  }

  try {
    // Parse times from the message
    const times = parseTimesFromMessage(message.content);

    if (times.length === 0) {
      return; // No times found, don't reply
    }

    // Build reply message
    let reply = '🕐 **Time(s) detected:**\n\n';
    
    for (const time of times) {
      reply += `**${time.original}** → ${time.discordFormatFull} | ${time.discordFormatRelative}\n`;
    }

    // Reply to the original message
    await message.reply(reply);
    
    console.log(`✉️  Replied to message from ${message.author.tag} with ${times.length} time(s)`);
  } catch (error) {
    console.error('❌ Error processing message:', error);
    // Don't reply on error to avoid spam
  }
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down TimeLord Bot...');
  client.destroy();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n👋 Shutting down TimeLord Bot...');
  client.destroy();
  process.exit(0);
});

// Login to Discord
const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('❌ DISCORD_TOKEN not found in environment variables');
  console.error('💡 Copy .env.example to .env and add your bot token');
  process.exit(1);
}

client.login(token).catch((error) => {
  console.error('❌ Failed to login to Discord:', error);
  process.exit(1);
});
