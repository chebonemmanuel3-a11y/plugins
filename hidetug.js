const { Module } = require("../main");
const config = require("../config");

Module(
  {
    pattern: "hidetag ?(.*)",
    desc: "Tags all group members except admins",
    use: "group",
  },
  async (message, match) => {
    try {
      if (!message.isGroup) {
        return await message.sendReply("_This command can only be used in a group!_");
      }

      const metadata = await message.client.groupMetadata(message.jid);
      const participants = metadata.participants;
      const admins = participants.filter(p => p.admin).map(p => p.id);

      let nonAdminJids = [];
      let mentionText = "";

      for (const participant of participants) {
        if (!admins.includes(participant.id)) {
          nonAdminJids.push(participant.id);
          mentionText += `@${participant.id.split("@")[0]} `;
        }
      }
      
      if (nonAdminJids.length === 0) {
        return await message.sendReply("_No non-admin members to tag._");
      }

      let replyMessage = match[1] ? match[1] : "⁬";
      await message.sendMessage(replyMessage, "text", {
        mentions: nonAdminJids,
      });

    } catch (error) {
      await message.sendReply(`_Error: ${error.message}_`);
    }
  }
);
