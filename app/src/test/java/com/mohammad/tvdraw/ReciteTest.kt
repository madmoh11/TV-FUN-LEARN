package com.mohammad.tvdraw

import org.junit.Assert.*
import org.junit.Test
import java.io.File

class ReciteTest {
    private val dir = "src/main/assets/quran/"
    private val q = Quran(File(dir + "quran-uthmani.txt").readText(), File(dir + "surahs.txt").readText(), File(dir + "quran-simple-clean.txt").readText())
    private fun rec(s: Int, a: Int, b: Int) = Recite((a..b).flatMap { n -> q.spoken(s, n).map { Recite.Item(n, it.from, it.to, it.say, it.whole) } })
    private var sid = 0
    /** One stretch of listening, heard the way a recogniser reports it: growing word by word, then final. */
    private fun Recite.say(text: String, alts: List<String> = emptyList()): Int { val w = text.split(' '); val id = ++sid; var f = 0
        for (n in 1..w.size) f = f or heard(id, false, 0, w.take(n)); return f or heard(id, true, 0, w, alts.map { it.split(' ') }) }
    private fun plain(s: Int, a: Int) = File(dir + "quran-simple-clean.txt").readLines().first { it.startsWith("$s|$a|") }.substringAfterLast('|').split(' ').filter { !Quran.isMark(it) }.joinToString(" ")

    @Test fun everyWordHasItsSpokenForm() {
        var joined = 0; var far = 0
        for (s in q.surahs) for (a in 1..s.ayahs) { val w = q.words(s.number, a); val sp = q.spoken(s.number, a)
            assertEquals("${s.number}:$a starts at its first word", 0, sp.first().from); assertEquals(w.size - 1, sp.last().to)
            assertTrue("${s.number}:$a leaves no word out", sp.zipWithNext().all { (x, y) -> y.from == x.to + 1 })
            for (x in sp) { assertTrue("${s.number}:$a", x.say.isNotEmpty() && x.say.all { it.isNotEmpty() }); assertFalse(Quran.isMark(w[x.from]) && x.from > 0)
                if (x.whole != null) continue
                if (x.say.size > 1) joined++
                if (Arabic.distance(Arabic.bones(w.subList(x.from, x.to + 1).joinToString("")), Arabic.bones(x.say.joinToString(""))) > 0) far++ } }
        assertEquals("words said as two or three, like the calling ya", 366, joined); assertTrue("only a handful of spellings differ in a consonant: $far", far in 1..110)
        assertEquals(listOf("يا", "ايها"), q.spoken(2, 21)[0].say); assertEquals(listOf("يا", "ابن", "ام"), q.spoken(20, 94).first { it.say.size == 3 }.say)
        assertEquals(listOf("الف", "لام", "ميم"), q.spoken(2, 1)[0].say); assertEquals("الم", q.spoken(2, 1)[0].whole); assertEquals(listOf("عين", "سين", "قاف"), q.spoken(42, 2)[0].say)
        assertEquals(29, q.surahs.count { q.spoken(it.number, 1)[0].whole != null }); assertNull(q.spoken(112, 1)[0].whole)
        assertTrue("the Tanzil copyright block stays in the file", File(dir + "quran-simple-clean.txt").readText().let { it.contains("Tanzil Quran Text") && it.contains("tanzil.net") })
    }
    @Test fun aWholeSurahRecitedRightIsWrittenWordByWord() {
        for (s in listOf(1, 36, 55, 67, 112, 114)) { val n = q.surah(s)!!.ayahs; val r = rec(s, 1, n)
            for (a in 1..n) { val f = r.say(plain(s, a).let { if (a == 1 && q.hasBasmala(s)) it.split(' ').drop(4).joinToString(" ") else it }); assertTrue("$s:$a", f and Recite.AYAH != 0); assertEquals(0, f and Recite.MISTAKE) }
            assertTrue("surah $s", r.done); assertEquals(0, r.mistakes) }
        // the whole Quran, each ayah on its own: nothing in the text trips the follower over
        for (s in q.surahs) for (a in 1..s.ayahs) { val r = rec(s.number, a, a); val t = plain(s.number, a).let { if (a == 1 && q.hasBasmala(s.number)) it.split(' ').drop(4).joinToString(" ") else it }
            r.heard(1, true, 0, t.split(' ')); assertTrue("${s.number}:$a", r.done && r.mistakes == 0) }
    }
    @Test fun aWrongWordWritesNothingUntilItIsSaidRight() {
        val r = rec(112, 1, 4)
        var f = r.say("قل هو الله الصمد"); assertTrue(f and Recite.MISTAKE != 0); assertTrue(r.pending); assertEquals(3, r.current); assertFalse(r.done)
        f = r.say("الله الصمد"); assertEquals("still waiting for the same word", 3, r.current); assertTrue(r.pending); assertEquals("one mistake, however often", 0, f and Recite.MISTAKE)
        f = r.say("احد"); assertEquals(4, r.current); assertFalse(r.pending); assertTrue(f and Recite.AYAH != 0); assertTrue(r.wrong[3]); assertEquals(1, r.mistakes)
        // a word left out
        val a = rec(1, 2, 2); a.say("الحمد رب العالمين"); assertEquals(1, a.current); assertTrue(a.pending)
        a.say("الحمد لله رب العالمين"); assertTrue("going back to the start of the ayah is a run-up, not more mistakes", a.done); assertEquals(1, a.mistakes)
    }
    @Test fun whatIsNotAMistake() {
        // the refuge and the basmala before the first word
        var r = rec(112, 1, 4); assertEquals(0, r.say("اعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم قل هو الله احد") and Recite.MISTAKE); assertEquals(4, r.current)
        r = rec(55, 1, 2); r.say("بسم الله الرحمن الرحيم الرحمن علم القران"); assertTrue(r.done); assertEquals(0, r.mistakes)
        r = rec(55, 1, 2); r.say("الرحمن علم القران"); assertTrue(r.done)
        r = rec(1, 1, 2); r.say("اعوذ بالله من الشيطان الرجيم"); r.say("بسم الله الرحمن الرحيم"); assertEquals(4, r.current); assertEquals(0, r.mistakes)
        r = rec(2, 255, 255); r.say("أعوذ بالله من الشيطان الرجيم"); r.say("الله لا اله الا هو"); assertEquals(5, r.current); assertEquals(0, r.mistakes)
        // a word put right in the same breath, and a word said again
        r = rec(1, 2, 2); assertEquals(0, r.say("الحمد لله ربي رب العالمين") and Recite.MISTAKE); assertTrue(r.done); assertEquals(0, r.mistakes)
        r = rec(1, 2, 3); r.say("الحمد لله رب"); r.say("لله رب العالمين الرحمن"); assertEquals(5, r.current); assertEquals(0, r.mistakes)
        // the last word of an unfinished stretch may still change
        r = rec(1, 2, 3); assertEquals(0, r.heard(90, false, 0, listOf("الحمد", "لله", "ربل")) and Recite.MISTAKE); assertEquals(2, r.current); assertFalse(r.pending)
        // the recogniser changes its mind: the mistake it caused is taken back
        r = rec(1, 2, 3); assertTrue(r.heard(91, false, 0, listOf("الحمد", "لله", "ربل", "عالمين", "الرحمن")) and Recite.MISTAKE != 0); assertTrue(r.pending)
        r.heard(91, false, 0, listOf("الحمد", "لله", "رب", "العالمين", "الرحمن")); assertFalse(r.pending); assertEquals(0, r.mistakes); assertEquals(5, r.current)
        // another way the recogniser heard the same words
        r = rec(112, 1, 1); r.say("قل هو الله احمد", listOf("قل هو الله أحد")); assertTrue(r.done); assertEquals(0, r.mistakes)
        // spelling habits: hamza, ta marbuta, alif maqsura, marks
        r = rec(1, 7, 7); r.say("صِرَاطَ الَّذِينَ انعمت عليهم غير المغضوب عليهم ولا الضالين"); assertTrue(r.done); assertEquals(0, r.mistakes)
        assertTrue(Arabic.same(Arabic.norm("آمَنُوا"), Arabic.norm("امنو"))); assertFalse(Arabic.same(Arabic.norm("الله"), Arabic.norm("إله"))); assertFalse(Arabic.same(Arabic.norm("يعلمون"), Arabic.norm("تعلمون"))); assertFalse(Arabic.same(Arabic.norm("قال"), Arabic.norm("قل")))
        assertTrue(Arabic.same(Arabic.norm("رحمة"), "رحمت")); assertFalse(Arabic.same(Arabic.norm("جعله"), "جعلت"))
    }
    private fun rec(s: Int, a: Int, b: Int, ease: Int) = Recite((a..b).flatMap { n -> q.spoken(s, n).map { Recite.Item(n, it.from, it.to, it.say, it.whole) } }, ease)

    @Test fun theOpeningLettersAreUnderstoodHoweverTheyAreWritten() {
        fun names(s: Int, a: Int) = q.spoken(s, a)[0].say
        fun rest(s: Int, a: Int) = q.spoken(s, a).drop(1).flatMap { it.say }
        /** Says the letters as [letters] and then the rest of the stretch: all of it must be followed with no mistake. */
        fun check(s: Int, a: Int, b: Int, letters: String) { val r = rec(s, a, b, 1)
            val tail = rest(s, a) + (a + 1..b).flatMap { n -> q.spoken(s, n).flatMap { it.say } }
            val f = r.say((letters + " " + tail.joinToString(" ")).trim())
            assertEquals("$s:$a '$letters' raised a mistake", 0, f and Recite.MISTAKE); assertTrue("$s:$a '$letters' was not followed to the end", r.done); assertEquals(0, r.mistakes) }
        val alm = names(2, 1); assertEquals(3, alm.size)
        fun long(w: String, n: Int) = w.replace("ا", "ا".repeat(n)).replace("ي", "ي".repeat(n))
        for (form in listOf(alm.joinToString(" "), q.spoken(2, 1)[0].whole!!, alm.joinToString(" ") { long(it, 5) }, alm[0] + " " + long(alm[1], 3) + " " + long(alm[2], 6),
            alm[0] + alm[1] + " " + alm[2], alm[0] + " " + alm[1] + alm[2], alm.joinToString(""), alm[0] + " " + alm[1].dropLast(1) + " " + alm[2], alm[0] + " " + alm[1] + " " + alm[2].dropLast(1) + "ن",
            alm[0] + " " + alm[1], "علم", "", "ا ل م", alm[0] + " " + alm[1].dropLast(1) + " م " + alm[2]))
            check(2, 1, 2, form)
        // the letters heard as one word and then written out by the recogniser a moment later: the echo is not a mistake
        var r = rec(2, 1, 2, 1); r.heard(7, false, 0, listOf(q.spoken(2, 1)[0].whole!!)); assertEquals(1, r.current)
        assertEquals(0, r.heard(8, true, 0, alm + rest(2, 2).take(0) + q.spoken(2, 2).flatMap { it.say }) and Recite.MISTAKE); assertTrue(r.done)
        // every surah that opens with letters: by their names, as one word of names, as the bare letters, stretched, and not heard at all
        var seen = 0
        for (su in q.surahs) { val a = if (su.number == 42) 2 else 1; val first = q.spoken(su.number, 1)[0]; if (first.whole == null) continue
            for (ay in 1..a) { val sp = q.spoken(su.number, ay)[0]; val b = minOf(su.ayahs, ay + 1); seen++
                check(su.number, ay, b, sp.say.joinToString(" ")); check(su.number, ay, b, sp.say.joinToString("")); check(su.number, ay, b, sp.whole!!)
                check(su.number, ay, b, sp.say.joinToString(" ") { long(it, 6) }); check(su.number, ay, b, "") } }
        assertEquals(30, seen)
        // a held sound written as a row of letters is the same word
        assertEquals(Arabic.norm("قال"), Arabic.norm("قاااال")); assertEquals(Arabic.norm("الله"), Arabic.norm("اللللله")); assertEquals("الله", Arabic.norm("الله"))
        // and a wrong word right after the letters is still a mistake
        r = rec(2, 1, 2, 1); val f = r.say(alm.joinToString(" ") + " خطا كبير جدا هنا"); assertTrue(f and Recite.MISTAKE != 0)
    }

    @Test fun lettersThatSoundAlikeAreTheRecognisersSlip() {
        val heard = plain(1, 6).replace('ص', 'س').replace('ط', 'ت')                 // the heavy letters written as their light twins
        assertNotEquals(plain(1, 6), heard)
        var r = rec(1, 6, 6, 1); assertEquals(0, r.say(heard) and Recite.MISTAKE); assertTrue(r.done); assertEquals(0, r.mistakes)
        r = rec(1, 6, 6, 0); assertTrue("exact listening does not forgive it", r.say(heard) and Recite.MISTAKE != 0)
        // look-alike words are still mistakes at the usual level, and only the easy level lets them through
        for (pair in listOf("تعلمون" to "يعلمون", "عليكم" to "عليهم", "قالوا" to "قال", "عليها" to "عليه", "نزل" to "انزل", "قتلوا" to "قاتلوا")) {
            assertFalse(pair.toString(), Arabic.near(Arabic.norm(pair.first), Arabic.norm(pair.second), 1))
            assertFalse(pair.toString(), Arabic.same(Arabic.norm(pair.first), Arabic.norm(pair.second))) }
        assertTrue(Arabic.near("عليكم", "عليهم", 2)); assertFalse("short words are never guessed", Arabic.near("من", "عن", 2)); assertFalse(Arabic.near("قال", "قل", 2))
        assertFalse(Arabic.near("الله", "اله", 1))
    }

    @Test fun startingTheAyahAgainIsFollowedHoweverLongItIs() {
        val w = plain(2, 255).split(' '); assertTrue(w.size > 40)
        // a slip at word 21, then the whole ayah from its first word
        var r = rec(2, 255, 255); var f = r.say((w.take(20) + "خطا").joinToString(" ")); assertTrue(f and Recite.MISTAKE != 0); val stuck = r.current
        f = r.say(w.take(30).joinToString(" ")); assertEquals("going over the ayah raises no new mistake", 0, f and Recite.MISTAKE)
        assertFalse(r.pending); assertTrue("and it goes on past the word that was missed", r.current > stuck + 5); assertEquals(1, r.mistakes)
        // the same with no slip at all: just starting again
        r = rec(2, 255, 255); r.say(w.take(25).joinToString(" ")); val at = r.current
        f = r.say(w.take(35).joinToString(" ")); assertEquals(0, f and Recite.MISTAKE); assertEquals(0, r.mistakes); assertTrue(r.current > at)
        // only the missed word, said right, is enough
        r = rec(2, 255, 255); r.say((w.take(20) + "خطا").joinToString(" ")); val miss = r.current
        f = r.say(w.subList(20, 26).joinToString(" ")); assertEquals(0, f and Recite.MISTAKE); assertFalse(r.pending); assertTrue(r.current > miss + 3)
        // a word misheard while going over what was already said is not judged
        r = rec(2, 255, 255); r.say(w.take(25).joinToString(" "))
        val again = w.take(32).toMutableList(); again[7] = "شيء"; again[15] = "كذا"
        f = r.say(again.joinToString(" ")); assertEquals(0, f and Recite.MISTAKE); assertEquals(0, r.mistakes); assertFalse(r.pending)
        // a new ayah about to begin: the one before it may be said again
        r = rec(1, 2, 4); r.say(plain(1, 2) + " " + plain(1, 3)); val two = r.current
        f = r.say(plain(1, 3) + " " + plain(1, 4)); assertEquals(0, f and Recite.MISTAKE); assertTrue(r.done); assertTrue(two < r.items.size)
    }

    @Test fun theEasyLevelShowsAWordAfterThreeTries() {
        var r = rec(112, 1, 4, 2); r.say("قل هو الله"); assertEquals(3, r.current)
        assertEquals(0, r.say("الصمد") and Recite.HELPED); assertEquals(0, r.say("الصمد") and Recite.HELPED); assertTrue(r.pending)
        val f = r.say("الصمد"); assertTrue(f and Recite.HELPED != 0); assertEquals("the word is shown and the recitation goes on", 4, r.current); assertFalse(r.pending)
        assertTrue("it stays a mistake", r.wrong[3]); assertEquals(1, r.mistakes)
        // the usual level waits for as long as it takes
        r = rec(112, 1, 4, 1); r.say("قل هو الله"); repeat(6) { r.say("الصمد") }; assertEquals(3, r.current); assertTrue(r.pending)
        // one word that the recogniser rewrites several times is one try
        r = rec(112, 1, 4, 2); r.say("قل هو الله")
        for (n in 0..5) r.heard(500, false, 0, listOf("الصمد", "ثم", "بعد")); assertEquals(3, r.current)
    }

    @Test fun wordsHeardAsTwoOrAsOneAndOpeningLetters() {
        var r = rec(2, 21, 21); r.say("يا ايها الناس اعبدوا"); assertEquals(3, r.current)
        r = rec(2, 21, 21); r.say("ياايها الناس"); assertEquals(2, r.current); r = rec(2, 21, 21); r.say("يأيها الناس"); assertEquals(2, r.current)
        r = rec(2, 21, 21); r.say("يا الناس"); assertEquals("half a word reveals nothing", 0, r.current); assertTrue(r.pending)
        r = rec(2, 1, 2); r.say("الف لام ميم ذلك الكتاب"); assertEquals(3, r.current); assertEquals(0, r.mistakes)
        r = rec(2, 1, 2); r.say("بسم الله الرحمن الرحيم الم ذلك الكتاب"); assertEquals(3, r.current)
        r = rec(2, 1, 2); r.say("ألف لام ميم"); assertEquals(1, r.current); r = rec(2, 1, 2); r.say("ذلك الكتاب"); assertEquals("letters the recogniser cannot write are not held against the reciter", 3, r.current)
        r = rec(19, 1, 2); r.say("كاف هاء ياء عين صاد ذكر رحمة ربك"); assertEquals(4, r.current); assertEquals(0, r.mistakes)
    }
    @Test fun aGrownUpCanHelp() {
        val r = rec(112, 1, 2); r.say("قل هو الرحمن"); assertTrue(r.pending)
        r.reveal(); assertEquals(3, r.current); assertFalse(r.pending); assertTrue(r.wrong[2])
        r.say("احد"); r.say("الله الصمت"); assertTrue(r.pending); r.accept(); assertTrue(r.done); assertFalse(r.wrong[5]); assertEquals(1, r.mistakes)
        // long stretches arrive from the phone in windows
        val f = rec(1, 2, 4); val w = "الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين".split(' ')
        f.heard(5, false, 0, w.take(4)); f.heard(5, true, 3, w.drop(3)); assertTrue(f.done); assertEquals(0, f.mistakes)
    }
}
