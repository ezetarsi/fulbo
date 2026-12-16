package ar.com.ezetarsi.fulbo;

import com.google.androidbrowserhelper.trusted.NotificationPermissionRequestHandler;

/** Recibe de Chrome las notificaciones de la web y los pedidos de permiso (Android 13+). */
public class DelegationService extends com.google.androidbrowserhelper.trusted.DelegationService {
    @Override
    public void onCreate() {
        super.onCreate();
        registerExtraCommandHandler(new NotificationPermissionRequestHandler());
    }
}
