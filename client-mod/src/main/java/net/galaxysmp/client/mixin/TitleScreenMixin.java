package net.galaxysmp.client.mixin;

import java.util.ArrayList;

import net.galaxysmp.client.GalaxyClient;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Swaps the vanilla "Singleplayer" button for "Join Galaxy SMP". */
@Mixin(TitleScreen.class)
public abstract class TitleScreenMixin extends Screen {
	protected TitleScreenMixin(Component title) {
		super(title);
	}

	@Inject(method = "init", at = @At("TAIL"))
	private void galaxyclient$replaceSingleplayer(CallbackInfo ci) {
		for (GuiEventListener child : new ArrayList<>(this.children())) {
			if (child instanceof AbstractWidget widget && GalaxyClient.isSingleplayerButton(widget)) {
				Button join = Button.builder(Component.translatable("galaxyclient.button.join"),
								b -> GalaxyClient.connect(this.minecraft, this))
						.bounds(widget.getX(), widget.getY(), widget.getWidth(), widget.getHeight())
						.build();
				this.removeWidget(widget);
				this.addRenderableWidget(join);
				return;
			}
		}
	}
}
