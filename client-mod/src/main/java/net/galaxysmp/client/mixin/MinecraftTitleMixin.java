package net.galaxysmp.client.mixin;

import net.galaxysmp.client.GalaxyClient;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Window title shows "Galaxy SMP" instead of "Minecraft 26.1.2". */
@Mixin(Minecraft.class)
public class MinecraftTitleMixin {
	@Inject(method = "createTitle", at = @At("RETURN"), cancellable = true)
	private void galaxyclient$title(CallbackInfoReturnable<String> cir) {
		cir.setReturnValue(GalaxyClient.SERVER_NAME);
	}
}
