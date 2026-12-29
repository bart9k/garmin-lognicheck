import Toybox.Application.Storage;
import Toybox.Lang;

// Co se stane po stisku. Vrací text krátkého potvrzení.
module Actions {
    const MAX_UNDO = 50;

    function complete(item as Dictionary, today as String) as String {
        var day = Day.load(today);
        var id = item["id"] as String;
        var goal = item["goal"] as Number;
        var c = Day.count(day, id);
        if (c >= goal) {
            return Text.get($.Rez.Strings.AlreadyDone);
        }
        if (Queue.isFull()) {
            return Text.get($.Rez.Strings.QueueFull);
        }
        c++;
        var text = "✅ " + item["name"];
        if (goal > 1) {
            text += " (" + c + "/" + goal + ")";
        }
        var n = Queue.add(text);
        (day["counts"] as Dictionary).put(id, c);
        remember(day, id, n, item["name"] as String);
        return goal > 1 ? Text.fill($.Rez.Strings.DoneOf, [c, goal]) : Text.get($.Rez.Strings.Done);
    }

    // Zapamatuje si zápis pro vrácení. id = úkol, "" = škála nebo poznámka.
    function remember(day as Dictionary, id as String, n as Number, label as String) as Void {
        var done = day["done"] as Array;
        done.add([id, n, label]);
        day["done"] = done.slice(-MAX_UNDO, null);
        Storage.setValue(Day.KEY, day as Dictionary<Storage.KeyType, Storage.ValueType>);
    }

    // Co by undo() vrátilo, např. "Vitamíny" nebo "Energie: 2/5". Nebo null.
    function undoName(today as String) as String? {
        var done = Day.load(today)["done"] as Array;
        if (done.size() == 0) {
            return null;
        }
        return doneName(done[done.size() - 1] as Array);
    }

    // Popis se ukládá u zápisu, položka mezitím mohla ze seznamu zmizet. Starší verze ho neukládala.
    function doneName(entry as Array) as String {
        if (entry.size() > 2) {
            return entry[2] as String;
        }
        var item = Items.find(entry[0] as String);
        return item == null ? entry[0] as String : item["name"] as String;
    }

    // Vrátí poslední dnešní zápis. Neodeslané jen zmizí z fronty, k odeslanému se zapíše vrácení.
    function undo(today as String) as String {
        var day = Day.load(today);
        var done = day["done"] as Array;
        if (done.size() == 0) {
            return Text.get($.Rez.Strings.NothingToUndo);
        }
        var last = done[done.size() - 1] as Array;
        var id = last[0] as String;
        var name = doneName(last);
        if (!Queue.cancel(last[1] as Number)) {
            if (Queue.isFull()) {
                return Text.get($.Rez.Strings.QueueFull);
            }
            Queue.add("↩️ " + name);
        }
        day["done"] = done.slice(0, -1);
        if (id.length() > 0) {
            var c = Day.count(day, id);
            (day["counts"] as Dictionary).put(id, c > 0 ? c - 1 : 0);
        }
        Storage.setValue(Day.KEY, day as Dictionary<Storage.KeyType, Storage.ValueType>);
        return Text.get($.Rez.Strings.Undone);
    }

    function logScale(item as Dictionary, value as Number, today as String) as String {
        return log("📊 ", item["name"] + ": " + value + "/" + item["max"], today);
    }

    // "Nálada" + "dobrá" se zapíše jako "Nálada: dobrá". Velikost písmen zůstává, němčina ji potřebuje.
    function logNote(item as Dictionary, text as String, today as String) as String {
        var prefix = item["prefix"] as String;
        if (prefix.length() > 0) {
            text = prefix + ": " + text;
        }
        return log("📝 ", text, today);
    }

    function log(icon as String, text as String, today as String) as String {
        if (Queue.isFull()) {
            return Text.get($.Rez.Strings.QueueFull);
        }
        remember(Day.load(today), "", Queue.add(icon + text), text);
        return Text.get($.Rez.Strings.Saved);
    }
}
