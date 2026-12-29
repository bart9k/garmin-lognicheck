import Toybox.Application;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

(:background, :glance)
class ChecklistApp extends Application.AppBase {
    (:typecheck([disableBackgroundCheck, disableGlanceCheck]))
    private var _main as MainView?;

    function initialize() {
        AppBase.initialize();
    }

    (:typecheck([disableBackgroundCheck, disableGlanceCheck]))
    function getInitialView() as [Views] or [Views, InputDelegates] {
        // Po zavření aplikace zkouší hodinky odesílat každých 5 minut (minimum Garminu).
        Background.registerForTemporalEvent(new Time.Duration(5 * 60));
        var view = new MainView();
        _main = view;
        return [view, new MainDelegate(view)];
    }

    // Uživatel změnil nastavení v telefonu při spuštěné aplikaci.
    (:typecheck([disableBackgroundCheck, disableGlanceCheck]))
    function onSettingsChanged() as Void {
        var view = _main;
        if (view != null) {
            view.onServerChanged();
        }
    }

    (:typecheck([disableBackgroundCheck]))
    function getGlanceView() as [GlanceView] or [GlanceView, GlanceViewDelegate] or Null {
        return [new ChecklistGlance()];
    }

    (:typecheck([disableGlanceCheck]))
    function getServiceDelegate() as [System.ServiceDelegate] {
        return [new BackgroundSender()];
    }

    (:typecheck([disableBackgroundCheck, disableGlanceCheck]))
    function onBackgroundData(data as Application.PersistableType) as Void {
        // Pozadí mohlo stáhnout nový seznam.
        Items.reload();
        WatchUi.requestUpdate();
    }
}

(:background)
class BackgroundSender extends System.ServiceDelegate {
    private var _sender as Sender?;
    private var _fetcher as ListFetcher?;

    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        if (!Server.ready() || Queue.pending().size() == 0) {
            Background.exit(null);
            return;
        }
        _sender = new Sender(method(:onSent));
        (_sender as Sender).send();
    }

    function onSent(code as Number) as Void {
        if (code == 200 && Queue.pending().size() > 0) {
            (_sender as Sender).send();
            return;
        }
        if (code == 200) {
            _fetcher = new ListFetcher(method(:onList));
            (_fetcher as ListFetcher).fetch();
            return;
        }
        Background.exit(code);
    }

    function onList(code as Number) as Void {
        Background.exit(code);
    }
}
