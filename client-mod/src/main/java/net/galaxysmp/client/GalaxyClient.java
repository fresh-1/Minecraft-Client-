package net.galaxysmp.client;

import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.chat.contents.TranslatableContents;

/**
 * Keeps the vanilla look. The title screen's "Singleplayer" button becomes
 * "Join Galaxy SMP" (see TitleScreenMixin) and the window is renamed
 * (see MinecraftTitleMixin). Multiplayer and everything else stay vanilla.
 */
public class GalaxyClient implements ClientModInitializer {
	public static final String SERVER_NAME = "Galaxy SMP";

	/** Set by the launcher with -Dgalaxy.server=host:port. */
	public static String serverAddress() {
		return System.getProperty("galaxy.server", "play.example.com:25565");
	}

	@Override
	public void onInitializeClient() {
	}

	public static boolean isSingleplayerButton(AbstractWidget widget) {
		return widget.getMessage().getContents() instanceof TranslatableContents tc
				&& "menu.singleplayer".equals(tc.getKey());
	}

	public static void connect(Minecraft client, Screen parent) {
		String address = serverAddress();
		ServerData data = new ServerData(SERVER_NAME, address, ServerData.Type.OTHER);
		ConnectScreen.startConnecting(parent, client, ServerAddress.parseString(address), data, false, null);
	}
}
