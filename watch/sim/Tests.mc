import Toybox.Application.Properties;
import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Test;

// Testy logiky (monkeydo -t). Síť nepoužívají, úspěšné odeslání napodobí Queue.raise.
(:test)
module T {
    const D1 = "2026-12-22";
    const D2 = "2026-12-23";

    function clear() as Void {
        Storage.clearValues();
        Items.store({ "version" => 0, "items" => list() });
    }

    function list() as Array<Dictionary> {
        return [
            { "id" => "protazeni", "type" => "task", "name" => "Protažení", "goal" => 2 },
            { "id" => "mickovani", "type" => "task", "name" => "Míčkování", "goal" => 1 },
            { "id" => "kniha", "type" => "task", "name" => "Čtení knihy", "goal" => 1 },
            { "id" => "vitaminy", "type" => "task", "name" => "Vitamíny", "goal" => 1 },
            { "id" => "energie", "type" => "scale", "name" => "Energie ráno", "min" => 0, "max" => 5, "start" => 0 },
            { "id" => "energie", "type" => "scale", "name" => "Energie", "min" => 1, "max" => 5, "start" => 3 },
            { "id" => "poznamka", "type" => "note", "name" => "Poznámka", "prefix" => "Deník",
                "texts" => ["Ztuhlá po ránu", "Po běhu bolí", "Bez potíží"] }
        ] as Array<Dictionary>;
    }

    function item(id as String) as Dictionary {
        return Items.find(id) as Dictionary;
    }

    function texts() as Array<String> {
        var q = Queue.pending();
        var r = [] as Array<String>;
        for (var i = 0; i < q.size(); i++) {
            r.add(q[i]["text"] as String);
        }
        return r;
    }

    function eq(a as Object?, b as Object?) as Void {
        Test.assertEqualMessage(a as Object, b as Object, a + " != " + b);
    }
}

(:test)
function splneniAPocitadlo(l as Test.Logger) as Boolean {
    T.clear();
    T.eq(Actions.complete(T.item("protazeni"), T.D1), Text.fill($.Rez.Strings.DoneOf, [1, 2]));
    T.eq(Actions.complete(T.item("protazeni"), T.D1), Text.fill($.Rez.Strings.DoneOf, [2, 2]));
    T.eq(Actions.complete(T.item("protazeni"), T.D1), Text.get($.Rez.Strings.AlreadyDone));
    T.eq(Actions.complete(T.item("vitaminy"), T.D1), Text.get($.Rez.Strings.Done));
    var p = Day.progress(Day.load(T.D1));
    T.eq(p[0], 3);
    T.eq(p[1], 5);
    var t = T.texts();
    T.eq(t.size(), 3);
    T.eq(t[0], "✅ Protažení (1/2)");
    T.eq(t[1], "✅ Protažení (2/2)");
    T.eq(t[2], "✅ Vitamíny");
    return true;
}

(:test)
function vraceniNeodeslaneho(l as Test.Logger) as Boolean {
    T.clear();
    Actions.complete(T.item("protazeni"), T.D1);
    T.eq(Actions.undo(T.D1), Text.get($.Rez.Strings.Undone));
    Actions.logScale(T.item("energie"), 2, T.D1);
    var t = T.texts();
    T.eq(t.size(), 1);
    T.eq(t[0], "📊 Energie ráno: 2/5");
    T.eq(Day.progress(Day.load(T.D1))[0], 0);
    T.eq(Actions.undo(T.D1), Text.get($.Rez.Strings.Undone));
    T.eq(Queue.pending().size(), 0);
    T.eq(Actions.undo(T.D1), Text.get($.Rez.Strings.NothingToUndo));
    return true;
}

(:test)
function vraceniOdeslaneho(l as Test.Logger) as Boolean {
    T.clear();
    Actions.complete(T.item("protazeni"), T.D1);
    Queue.raise("tried", 1);
    Queue.raise("sent", 1);
    T.eq(Queue.pending().size(), 0);
    Actions.undo(T.D1);
    var t = T.texts();
    T.eq(t.size(), 1);
    T.eq(t[0], "↩️ Protažení");
    T.eq(Day.count(Day.load(T.D1), "protazeni"), 0);
    return true;
}

// Odeslání bez odpovědi: server záznam možná má, proto zůstává a přidá se vrácení.
(:test)
function vraceniPriNejistemOdeslani(l as Test.Logger) as Boolean {
    T.clear();
    Actions.complete(T.item("vitaminy"), T.D1);
    Queue.raise("tried", 1);
    Actions.undo(T.D1);
    var t = T.texts();
    T.eq(t.size(), 2);
    T.eq(t[0], "✅ Vitamíny");
    T.eq(t[1], "↩️ Vitamíny");
    return true;
}

(:test)
function pulnocNulujePostupNeFrontu(l as Test.Logger) as Boolean {
    T.clear();
    Actions.complete(T.item("mickovani"), T.D1);
    T.eq(Day.progress(Day.load(T.D1))[0], 1);
    T.eq(Day.progress(Day.load(T.D2))[0], 0);
    T.eq(Queue.pending().size(), 1);
    T.eq(Actions.undo(T.D2), Text.get($.Rez.Strings.NothingToUndo));
    T.eq(Actions.complete(T.item("mickovani"), T.D2), Text.get($.Rez.Strings.Done));
    T.eq(Queue.pending().size(), 2);
    return true;
}

(:test)
function zaznamPridanyBehemOdesilaniZustane(l as Test.Logger) as Boolean {
    T.clear();
    Queue.add("📝 Únava");
    Queue.raise("tried", 1);
    Queue.add("📝 Špatný spánek");
    Queue.raise("sent", 1);
    var t = T.texts();
    T.eq(t.size(), 1);
    T.eq(t[0], "📝 Špatný spánek");
    var a = Queue.pending()[0]["id"] as String;
    Queue.add("📝 Únava");
    Test.assert(!a.equals(Queue.pending()[1]["id"]));
    return true;
}

(:test)
function plnaFrontaNicNeztrati(l as Test.Logger) as Boolean {
    T.clear();
    for (var i = 0; i < Queue.MAX; i++) {
        Queue.add("📝 Deník: Ztuhlá po ránu");
    }
    T.eq(Actions.complete(T.item("vitaminy"), T.D1), Text.get($.Rez.Strings.QueueFull));
    T.eq(Day.progress(Day.load(T.D1))[0], 0);
    T.eq(Queue.pending().size(), Queue.MAX);
    T.clear();
    return true;
}

(:test)
function poznamkyPodleZadani(l as Test.Logger) as Boolean {
    T.clear();
    var note = T.item("poznamka");
    var texts = note["texts"] as Array<String>;
    T.eq(texts.size(), 3);
    Actions.logNote(note, texts[0], T.D1);
    Actions.logNote(note, "Klidný den", T.D1);
    note = { "prefix" => "" };
    Actions.logNote(note, "Únava", T.D1);
    var t = T.texts();
    T.eq(t[0], "📝 Deník: Ztuhlá po ránu");
    T.eq(t[1], "📝 Deník: Klidný den");
    T.eq(t[2], "📝 Únava");
    return true;
}

(:test)
function nabidkaVraceni(l as Test.Logger) as Boolean {
    T.clear();
    Test.assert(Actions.undoName(T.D1) == null);
    Actions.complete(T.item("mickovani"), T.D1);
    Actions.complete(T.item("vitaminy"), T.D1);
    T.eq(Actions.undoName(T.D1), "Vitamíny");
    Test.assert(Actions.undoName(T.D2) == null);
    Actions.undo(T.D1);
    T.eq(Actions.undoName(T.D1), "Míčkování");
    Actions.undo(T.D1);
    Test.assert(Actions.undoName(T.D1) == null);
    T.clear();
    return true;
}

(:test)
function zmenaSeznamuZachovaPostupAFrontu(l as Test.Logger) as Boolean {
    T.clear();
    Actions.complete(T.item("vitaminy"), T.D1);
    Actions.complete(T.item("protazeni"), T.D1);
    // Přejmenování, změna pořadí, nová položka, Protažení odebráno.
    Test.assert(Items.store({ "version" => 3, "items" => [
        { "id" => "novy", "type" => "task", "name" => "Nový", "goal" => 1 },
        { "id" => "vitaminy", "type" => "task", "name" => "Vitamíny D", "goal" => 2 }
    ] }));
    T.eq(Items.version(), 3);
    var day = Day.load(T.D1);
    T.eq(Day.count(day, "vitaminy"), 1);
    T.eq(Day.progress(day)[0], 1);
    T.eq(Day.progress(day)[1], 3);
    T.eq(Queue.pending().size(), 2);
    // Vrátit jde i splnění odebrané položky, pod původním názvem.
    T.eq(Actions.undoName(T.D1), "Protažení");
    T.eq(Actions.undo(T.D1), Text.get($.Rez.Strings.Undone));
    T.eq(Queue.pending().size(), 1);
    T.eq(Actions.complete(T.item("vitaminy"), T.D1), Text.fill($.Rez.Strings.DoneOf, [2, 2]));
    T.clear();
    return true;
}

(:test)
function neplatnySeznamNicNezmeni(l as Test.Logger) as Boolean {
    T.clear();
    var good = [{ "id" => "a", "type" => "task", "name" => "A", "goal" => 1 }];
    Test.assert(Items.store({ "version" => 1, "items" => good }));
    var bad = [
        null, "text", {}, { "version" => 2 }, { "version" => 2, "items" => [] }, { "items" => good },
        { "version" => 2, "items" => [{ "id" => "a", "type" => "task", "name" => "A" }] },
        { "version" => 2, "items" => [{ "id" => "a", "type" => "task", "name" => "A", "goal" => "1" }] },
        { "version" => 2, "items" => [{ "id" => "a", "type" => "jiny", "name" => "A" }] },
        { "version" => 2, "items" => [{ "id" => "a", "type" => "scale", "name" => "A", "min" => 5, "max" => 1, "start" => 1 }] },
        { "version" => 2, "items" => [{ "id" => "a", "type" => "note", "name" => "A", "prefix" => "", "texts" => [] }] }
    ] as Array;
    for (var i = 0; i < bad.size(); i++) {
        Test.assert(!Items.store(bad[i]));
    }
    T.eq(Items.version(), 1);
    T.eq(Items.all().size(), 1);
    T.clear();
    T.eq(Items.all().size(), 7);
    return true;
}

(:test)
function vraceniJdePresneOdNejnovejsiho(l as Test.Logger) as Boolean {
    T.clear();
    Actions.complete(T.item("protazeni"), T.D1);
    Actions.logScale(T.item("energie"), 2, T.D1);
    Actions.complete(T.item("kniha"), T.D1);
    Actions.logNote(T.item("poznamka"), "Bez potíží", T.D1);
    Queue.raise("tried", 3);
    Queue.raise("sent", 3);
    // Neodeslaná poznámka jen zmizí.
    T.eq(Actions.undoName(T.D1), "Deník: Bez potíží");
    Actions.undo(T.D1);
    T.eq(Queue.pending().size(), 0);
    // K odeslaným se připíše vrácení. Škála nemění postup.
    T.eq(Actions.undoName(T.D1), "Čtení knihy");
    Actions.undo(T.D1);
    T.eq(Actions.undoName(T.D1), "Energie ráno: 2/5");
    T.eq(Day.progress(Day.load(T.D1))[0], 1);
    Actions.undo(T.D1);
    T.eq(Day.progress(Day.load(T.D1))[0], 1);
    T.eq(Actions.undoName(T.D1), "Protažení");
    Actions.undo(T.D1);
    Test.assert(Actions.undoName(T.D1) == null);
    T.eq(Day.progress(Day.load(T.D1))[0], 0);
    var t = T.texts();
    T.eq(t.size(), 3);
    T.eq(t[0], "↩️ Čtení knihy");
    T.eq(t[1], "↩️ Energie ráno: 2/5");
    T.eq(t[2], "↩️ Protažení");
    T.clear();
    return true;
}

// Data uložená předchozí verzí: splnění s názvem i bez něj, škála mezi nimi se neukládala.
(:test)
function dataStarsiVerzeZustanou(l as Test.Logger) as Boolean {
    T.clear();
    Queue.add("✅ Vitamíny");
    Queue.add("✅ Míčkování");
    Storage.setValue(Day.KEY, { "day" => T.D1, "counts" => { "vitaminy" => 1, "mickovani" => 1 },
        "done" => [["vitaminy", 1], ["mickovani", 2, "Míčkování"]] });
    T.eq(Day.progress(Day.load(T.D1))[0], 2);
    Actions.logScale(T.item("energie"), 4, T.D1);
    T.eq(Actions.undoName(T.D1), "Energie: 4/5");
    Actions.undo(T.D1);
    T.eq(Actions.undoName(T.D1), "Míčkování");
    Actions.undo(T.D1);
    T.eq(Actions.undoName(T.D1), "Vitamíny");
    Actions.undo(T.D1);
    T.eq(Queue.pending().size(), 0);
    T.eq(Day.progress(Day.load(T.D1))[0], 0);
    T.clear();
    return true;
}

(:test)
function vraceniMaStrop(l as Test.Logger) as Boolean {
    T.clear();
    for (var i = 0; i < Actions.MAX_UNDO + 5; i++) {
        Actions.logScale(T.item("energie"), i % 5 + 1, T.D1);
    }
    var done = Day.load(T.D1)["done"] as Array;
    T.eq(done.size(), Actions.MAX_UNDO);
    T.eq((done[done.size() - 1] as Array)[1], Actions.MAX_UNDO + 5);
    T.clear();
    return true;
}

(:test)
function nastaveniSnasiPreklepy(l as Test.Logger) as Boolean {
    var url = Properties.getValue("serverUrl") as String;
    var key = Properties.getValue("serverKey") as String;
    Properties.setValue("serverUrl", " lognicheck.example.workers.dev/ \n");
    Properties.setValue("serverKey", "Bearer abc 123\n");
    T.eq(Server.url(), "https://lognicheck.example.workers.dev");
    T.eq(Server.token(), "abc123");
    Test.assert(Server.ready());
    Properties.setValue("serverUrl", "");
    T.eq(Server.url(), "");
    Test.assert(!Server.ready());
    Properties.setValue("serverUrl", url);
    Properties.setValue("serverKey", key);
    return true;
}

// Po změně serveru se seznam stáhne celý, i kdyby měl náhodou stejnou verzi. Do té doby platí dosavadní.
(:test)
function jinyServerChceCelySeznam(l as Test.Logger) as Boolean {
    var url = Properties.getValue("serverUrl") as String;
    Storage.clearValues();
    Items.reload();
    T.eq(Items.version(), -1);
    T.eq(Items.all().size(), 0);
    T.clear();
    T.eq(Items.version(), 0);
    Properties.setValue("serverUrl", "https://jiny.example");
    T.eq(Items.version(), -1);
    T.eq(Items.all().size(), 7);
    Properties.setValue("serverUrl", url);
    T.eq(Items.version(), 0);
    return true;
}
