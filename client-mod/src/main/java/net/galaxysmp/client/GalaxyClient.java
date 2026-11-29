package net.galaxysmp.client;

import java.util.List;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;

/**
 * Keeps the vanilla title screen, but swaps the "Singleplayer" button for
 * "Join Galaxy SMP", which connects straight to the server. Multiplayer and
 * everything else stay vanilla.
 */
public class GalaxyClient implements ClientModInitializer {
	public static final String SERVER_NAME = "Galaxy SMP";

	/** Set by the launcher with -Dgalaxy.server=host:port. */
	public static String serverAddress() {
		return System.getProperty("galaxy.server", "play.example.com:25565");
	}

	@Override
	public void onInitializeClient() {
		ScreenEvents.AFTER_INIT.register((client, screen, width, height) -> {
			if (screen instanceof TitleScreen) {
				replaceSingleplayer(client, screen);
			}
		});
	}

	private static void replaceSingleplayer(Minecraft client, Screen screen) {
		List<AbstractWidget> buttons = Screens.getButtons(screen);
		for (int i = 0; i < buttons.size(); i++) {
			AbstractWidget widget = buttons.get(i);
			if (isSingleplayerButton(widget)) {
				Button join = Button.builder(Component.translatable("galaxyclient.button.join"), b -> connect(client, screen))
						.bounds(widget.getX(), widget.getY(), widget.getWidth(), widget.getHeight())
						.build();
				buttons.remove(i);
				buttons.add(join);
				return;
			}
		}
	}

	private static boolean isSingleplayerButton(AbstractWidget widget) {
		return widget.getMessage().getContents() instanceof TranslatableContents tc
				&& "menu.singleplayer".equals(tc.getKey());
	}

	private static void connect(Minecraft client, Screen parent) {
		String address = serverAddress();
		ServerData data = new ServerData(SERVER_NAME, address, ServerData.Type.OTHER);
		ConnectScreen.startConnecting(parent, client, ServerAddress.parseString(address), data, false, null);
	}
}
