import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;

// Dnešní postup. Stav patří ke konkrétnímu dni, s novým datem začíná od nuly.
//   counts : { id položky => počet splnění }
//   done   : [[id úkolu nebo "", pořadové číslo záznamu, popis], ...] kvůli vrácení
(:glance)
module Day {
    const KEY = "day";

    function today() as String {
        var t = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return Lang.format("$1$-$2$-$3$", [t.year, (t.month as Number).format("%02d"), t.day.format("%02d")]);
    }

    function load(today as String) as Dictionary {
        var d = Storage.getValue(KEY);
        if (d instanceof Dictionary && today.equals(d["day"])) {
            return d as Dictionary;
        }
        return { "day" => today, "counts" => {}, "done" => [] };
    }

    function count(day as Dictionary, id as String) as Number {
        var c = (day["counts"] as Dictionary)[id];
        return c instanceof Number ? c : 0;
    }

    // [splněno, celkem] za všechny úkoly, např. [3, 5].
    function progress(day as Dictionary) as Array<Number> {
        var items = Items.all();
        var done = 0;
        var total = 0;
        for (var i = 0; i < items.size(); i++) {
            if ("task".equals(items[i]["type"])) {
                var goal = items[i]["goal"] as Number;
                var c = count(day, items[i]["id"] as String);
                done += c < goal ? c : goal;
                total += goal;
            }
        }
        return [done, total] as Array<Number>;
    }
}
