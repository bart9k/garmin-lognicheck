import Toybox.Application;
import Toybox.Application.Properties;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Jen pro simulátor: aplikace si bere povely z místního serveru (tools/server.mjs)
// a volá stejné obsluhy jako tlačítka. Do ostré verze se nepřekládá.
(:background, :glance)
class SimApp extends ChecklistApp {
    function initialize() {
        ChecklistApp.initialize();
    }

    (:typecheck([disableBackgroundCheck, disableGlanceCheck]))
    function getInitialView() as [Views] or [Views, InputDelegates] {
        Pilot.start();
        return ChecklistApp.getInitialView();
    }
}

module Pilot {
    var _timer as Timer.Timer?;
    var _handler as PilotHandler?;

    function start() as Void {
        _handler = new PilotHandler();
        _timer = new Timer.Timer();
        (_timer as Timer.Timer).start((_handler as PilotHandler).method(:poll), 400, true);
    }
}

class PilotHandler {
    private const HOST = "http://127.0.0.1:8799";
    private const KEY = "test-key-0123456789";
    private var _busy as Boolean = false;
    private var _state as String = "";
    private var _n as Number = 0;

    function initialize() {
    }

    function poll() as Void {
        if (_busy) {
            return;
        }
        _busy = true;
        Communications.makeWebRequest(HOST + "/_cmd", { "s" => _state },
            { :method => Communications.HTTP_REQUEST_METHOD_GET,
              :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON }, method(:onCommand));
    }

    function onCommand(code as Number, data as Dictionary or String or Null) as Void {
        _busy = false;
        if (code != 200) {
            _state = "chyba " + code;
        }
        if (code != 200 || !(data instanceof Dictionary) || "".equals(data["cmd"])) {
            return;
        }
        var cmd = data["cmd"] as String;
        var current = WatchUi.getCurrentView()[1];
        if (cmd.equals("reset")) {
            Storage.clearValues();
            Items.reload();
        } else if (cmd.equals("nenastaveno") || cmd.equals("nastaveno") || cmd.equals("spatnyklic")) {
            // Jako změna nastavení v telefonu.
            Properties.setValue("serverUrl", cmd.equals("nenastaveno") ? "" : HOST);
            Properties.setValue("serverKey", cmd.equals("nastaveno") ? KEY : "jiny-klic");
            Application.getApp().onSettingsChanged();
        } else if (cmd.equals("vcera")) {
            var day = Day.load(Day.today());
            day["day"] = "2000-01-01";
            Storage.setValue(Day.KEY, day as Dictionary<Storage.KeyType, Storage.ValueType>);
        } else if (cmd.equals("back")) {
            WatchUi.popView(WatchUi.SLIDE_RIGHT);
        } else if (cmd.equals("glance")) {
            WatchUi.pushView(new GlancePreview(), null, WatchUi.SLIDE_IMMEDIATE);
        } else if (cmd.equals("verze")) {
            (current as MainDelegate).onMenu();
        } else if (cmd.equals("exit")) {
            System.exit();
        } else if (current instanceof ListDelegate) {
            if (cmd.equals("select")) {
                current.select();
            } else if (cmd.equals("down")) {
                current.onNextPage();
            } else if (cmd.equals("up")) {
                current.onPreviousPage();
            }
        }
        WatchUi.requestUpdate();
        var p = Day.progress(Day.load(Day.today()));
        _n++;
        _state = _n + " " + cmd + " " + (current instanceof ListDelegate) + " postup=" + p[0] + "/" + p[1]
            + " verze=" + Items.version() + "/" + Items.all().size() + " fronta=" + Queue.pending().size() + " counter=" + Queue.number("counter")
            + " tried=" + Queue.number("tried") + " sent=" + Queue.number("sent");
    }
}

// Náhled glance uvnitř aplikace: kreslí ho skutečná třída ChecklistGlance do menší plochy.
class GlancePreview extends WatchUi.View {
    function initialize() {
        View.initialize();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Draw.clear(dc);
        var ref = Graphics.createBufferedBitmap({ :width => w * 7 / 10, :height => h / 4 });
        var bitmap = ref.get() as Graphics.BufferedBitmap;
        var inner = bitmap.getDc();
        inner.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        inner.clear();
        new ChecklistGlance().onUpdate(inner);
        dc.drawBitmap(w * 22 / 100, h * 3 / 8, bitmap);
    }
}
