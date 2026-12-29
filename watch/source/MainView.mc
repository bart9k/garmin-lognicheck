import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

class MainView extends WatchUi.View {
    private var _items as Array<Dictionary>;
    private var _index as Number = 0;
    private var _sender as Sender;
    private var _fetcher as ListFetcher;
    private var _sending as Boolean = false;
    private var _fetching as Boolean = false;
    private var _listChecked as Boolean = false;
    private var _error as Number = 0;
    private var _listError as Number = 0;
    private var _tick as Timer.Timer = new Timer.Timer();
    private var _toastTimer as Timer.Timer = new Timer.Timer();
    private var _toast as String?;
    private var _toastSub as String = "";

    function initialize() {
        View.initialize();
        _items = Items.all();
        _sender = new Sender(method(:onSent));
        _fetcher = new ListFetcher(method(:onList));
    }

    function onShow() as Void {
        // Hlídá půlnoc a zkouší znovu odeslat frontu, když se telefon připojí.
        _tick.start(method(:onTick), 30000, true);
        sendNext();
        fetchList();
    }

    function onHide() as Void {
        _tick.stop();
    }

    function onTick() as Void {
        sendNext();
        fetchList();
        WatchUi.requestUpdate();
    }

    function sendNext() as Void {
        if (_sending || !Server.ready() || Queue.pending().size() == 0 || !System.getDeviceSettings().phoneConnected) {
            return;
        }
        _sending = true;
        _sender.send();
    }

    function onSent(code as Number) as Void {
        _sending = false;
        _error = code == 200 ? 0 : code;
        if (code == 200) {
            sendNext();
        }
        WatchUi.requestUpdate();
    }

    // Seznam se stahuje jednou za otevření aplikace. Bez spojení nebo při výpadku serveru to zkouší znovu.
    function fetchList() as Void {
        if (_listChecked || _fetching || !Server.ready() || !System.getDeviceSettings().phoneConnected) {
            return;
        }
        _fetching = true;
        _fetcher.fetch();
    }

    function onList(code as Number) as Void {
        _fetching = false;
        _listError = code == 200 ? 0 : code;
        // Dokud žádný seznam není, zkouší se to dál, uživatel zrovna může opravovat nastavení.
        _listChecked = code == 200 || (code > 0 && code < 500 && Items.all().size() > 0);
        WatchUi.requestUpdate();
    }

    // V telefonu se změnila adresa nebo klíč.
    function onServerChanged() as Void {
        _listChecked = false;
        _error = 0;
        _listError = 0;
        fetchList();
        sendNext();
        WatchUi.requestUpdate();
    }

    // Bez nastaveného serveru nebo bez seznamu není co ovládat, místo seznamu je vysvětlení.
    private function blocked() as Boolean {
        return !Server.ready() || Items.all().size() == 0;
    }

    private function drawBlocked(dc as Graphics.Dc) as Void {
        if (!Server.ready()) {
            Draw.message(dc, Text.get($.Rez.Strings.SetupTitle), Text.get($.Rez.Strings.SetupText));
        } else if (!System.getDeviceSettings().phoneConnected) {
            Draw.message(dc, Text.get($.Rez.Strings.NoPhone), Text.get($.Rez.Strings.NoPhoneText));
        } else if (_listError == 0) {
            Draw.message(dc, Text.get($.Rez.Strings.AppName), Text.get($.Rez.Strings.Loading));
        } else {
            Draw.message(dc, errorText(_listError), Text.get(_listError == 401 ? $.Rez.Strings.WrongKeyText : $.Rez.Strings.ErrorHelp));
        }
    }

    private function errorText(code as Number) as String {
        return code == 401 ? Text.get($.Rez.Strings.WrongKey) : Text.fill($.Rez.Strings.ErrorCode, [code]);
    }

    // Převezme změněný seznam a drží výběr na stejné položce.
    private function refreshItems() as Void {
        var fresh = Items.all();
        if (fresh == _items) {
            return;
        }
        var index = 0;
        if (_index >= _items.size()) {
            index = fresh.size();
        } else {
            for (var i = 0; i < fresh.size(); i++) {
                if ((fresh[i]["id"] as String).equals(_items[_index]["id"])) {
                    index = i;
                }
            }
        }
        _items = fresh;
        _index = index;
    }

    // Poslední řádek seznamu je „Vrátit poslední“, když je dnes co vracet.
    private function rowCount() as Number {
        return _items.size() + (Actions.undoName(Day.today()) == null ? 0 : 1);
    }

    function move(by as Number) as Void {
        if (blocked()) {
            return;
        }
        var n = rowCount();
        _index = (_index + by + n) % n;
        WatchUi.requestUpdate();
    }

    // Potvrzení vybrané položky (START nebo klepnutí).
    function select() as Void {
        if (blocked()) {
            onServerChanged();
            return;
        }
        if (_index >= _items.size()) {
            undo();
            return;
        }
        var item = _items[_index];
        var type = item["type"] as String;
        if (type.equals("task")) {
            confirm(Actions.complete(item, Day.today()), item["name"] as String);
        } else if (type.equals("scale")) {
            var scale = new ScaleView(self, item);
            WatchUi.pushView(scale, new ScaleDelegate(scale), WatchUi.SLIDE_LEFT);
        } else {
            var notes = new NotesView(self, item);
            WatchUi.pushView(notes, new NotesDelegate(notes), WatchUi.SLIDE_LEFT);
        }
    }

    function undo() as Void {
        var name = Actions.undoName(Day.today());
        var result = Actions.undo(Day.today());
        if (_index >= rowCount()) {
            _index = 0;
        }
        confirm(result, name == null ? "" : name);
    }

    // Krátké potvrzení přes celý displej, pak se vrátí seznam.
    function confirm(text as String, sub as String) as Void {
        _toast = text;
        _toastSub = sub;
        _toastTimer.stop();
        _toastTimer.start(method(:onToastEnd), 1500, false);
        if (Attention has :vibrate) {
            Attention.vibrate([new Attention.VibeProfile(50, 150)] as Array<Attention.VibeProfile>);
        }
        sendNext();
        WatchUi.requestUpdate();
    }

    function onToastEnd() as Void {
        _toast = null;
        WatchUi.requestUpdate();
    }

    private function footer() as String {
        var n = Queue.pending().size();
        if (n == 0) {
            return "";
        }
        if (_error != 0 && !_sending) {
            return Text.fill($.Rez.Strings.ErrorWaiting, [Text.fill($.Rez.Strings.ErrorCode, [_error]), n]);
        }
        return Text.fill($.Rez.Strings.Waiting, [n]);
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var toast = _toast;
        if (toast != null) {
            Draw.clear(dc);
            Draw.text(dc, 0.42, 0.90, [Graphics.FONT_LARGE, Graphics.FONT_MEDIUM, Graphics.FONT_SMALL] as Array<Graphics.FontDefinition>,
                Graphics.COLOR_GREEN, toast);
            Draw.text(dc, 0.60, 0.90, [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>,
                Graphics.COLOR_WHITE, _toastSub);
            return;
        }
        if (blocked()) {
            drawBlocked(dc);
            return;
        }
        refreshItems();
        var day = Day.load(Day.today());
        var rows = [] as Array<Array>;
        for (var i = 0; i < _items.size(); i++) {
            var item = _items[i];
            if ("task".equals(item["type"])) {
                var c = Day.count(day, item["id"] as String);
                var goal = item["goal"] as Number;
                rows.add([item["name"], c >= goal ? Text.fill($.Rez.Strings.TaskDone, [c, goal]) : c + "/" + goal,
                    c >= goal ? Graphics.COLOR_GREEN : Graphics.COLOR_WHITE]);
            } else {
                rows.add([item["name"], Text.get($.Rez.Strings.Log), Graphics.COLOR_BLUE]);
            }
        }
        var undo = Actions.undoName(Day.today());
        if (undo != null) {
            rows.add([Text.get($.Rez.Strings.UndoLast), undo, Graphics.COLOR_YELLOW]);
        }
        if (_index >= rows.size()) {
            _index = 0;
        }
        var p = Day.progress(day);
        Draw.list(dc, Text.fill($.Rez.Strings.Today, [p[0], p[1]]), rows, _index, footer());
    }
}

class MainDelegate extends ListDelegate {
    private var _view as MainView;

    function initialize(view as MainView) {
        ListDelegate.initialize();
        _view = view;
    }

    function move(by as Number) as Void {
        _view.move(by);
    }

    function select() as Void {
        _view.select();
    }

    // Verze: podržení UP, nebo prstu na displeji (podržení UP může mít uživatel obsazené zkratkou hodinek,
    // novější Venu a vívoactive ho nemají vůbec).
    function onMenu() as Boolean {
        WatchUi.pushView(new AboutView(), new AboutDelegate(), WatchUi.SLIDE_UP);
        return true;
    }

    function onHold(event as WatchUi.ClickEvent) as Boolean {
        return onMenu();
    }
}
