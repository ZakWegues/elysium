// As mãos do Lume: fotografa a tela, lê os controles da janela e usa o cursor de verdade.
// Conversa por linhas JSON na entrada e na saída. Quando a entrada fecha (o app saiu ou travou),
// devolve o cursor original e termina.
//   maos.exe             funciona de verdade
//   maos.exe --simular   não mexe no mouse, no teclado nem no cursor; só diz o que faria
//   maos.exe --restaurar só devolve o cursor original
//   maos.exe --jogo      só diz o que está na frente (modoJogo.ts) e sai
using System;
using System.Collections.Generic;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

class Parado : Exception { public Parado(string m) : base(m) { } }

static class Maos
{
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct ICONINFO { public bool fIcon; public int xHotspot, yHotspot; public IntPtr hbmMask, hbmColor; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy, mouseData, dwFlags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk, scan; public int flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Explicit)] struct UNIAO { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public int type; public UNIAO u; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr pai, IntPtr depois, string classe, string nome);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    delegate bool EnumProc(IntPtr h, IntPtr p);

    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll")] static extern int GetDpiForSystem();
    [DllImport("user32.dll")] static extern bool SetSystemCursor(IntPtr h, uint id);
    [DllImport("user32.dll")] static extern IntPtr CopyIcon(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr CreateIconIndirect(ref ICONINFO i);
    [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr h, out ICONINFO i);
    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint b, IntPtr c, uint d);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int como);
    [DllImport("user32.dll")] static extern void keybd_event(byte tecla, byte scan, uint como, UIntPtr extra);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
    [DllImport("gdi32.dll")] static extern bool StretchBlt(IntPtr a, int x, int y, int w, int h, IntPtr b, int x2, int y2, int w2, int h2, int op);
    [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr a, int modo);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
    [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] static extern int DwmCaixa(IntPtr h, int a, out RECT v, int s);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr depois, int x, int y, int w, int a, uint como);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint como);
    [StructLayout(LayoutKind.Sequential)] struct MONITOR { public int Tam; public RECT Tudo, Util; public uint F; }
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MONITOR i);
    [StructLayout(LayoutKind.Sequential)] struct CURSOR { public int Tam, F; public IntPtr Icone; public POINT Onde; }
    [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CURSOR c);
    [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int s);

    static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    static readonly BlockingCollection<Dictionary<string, object>> fila = new BlockingCollection<Dictionary<string, object>>();
    static readonly object saida = new object();
    static volatile bool parar;
    static bool simular;
    static string[] bloqueados = new string[0]; // programas e títulos que o Lume não vê nem toca
    static POINT? ultima; // onde o Lume deixou o cursor; se mudou, foi a pessoa

    static void Main(string[] args)
    {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        if (Array.IndexOf(args, "--jogo") >= 0) Console.WriteLine(NaFrente());
        else Rodar(args);
    }

    // Fora do Main: assim o --jogo, que roda com a partida aberta, não carrega o que é só das mãos.
    static void Rodar(string[] args)
    {
        if (Array.IndexOf(args, "--restaurar") >= 0) { Despir(); return; }
        simular = Array.IndexOf(args, "--simular") >= 0;
        Console.OutputEncoding = new UTF8Encoding(false);
        AppDomain.CurrentDomain.ProcessExit += delegate { Despir(); };
        Console.CancelKeyPress += delegate { Despir(); };
        var t = new Thread(Trabalhar) { IsBackground = true };
        t.SetApartmentState(ApartmentState.MTA);
        t.Start();
        var entrada = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
        string linha;
        while ((linha = entrada.ReadLine()) != null)
        {
            Dictionary<string, object> c;
            try { c = json.Deserialize<Dictionary<string, object>>(linha); } catch { continue; }
            if (c == null) continue;
            if (S(c, "cmd") == "parar") { parar = true; Responder(c, new Dictionary<string, object>()); }
            else fila.Add(c);
        }
        parar = true;
        Gravador.Desligar();
        Despir();
        Environment.Exit(0);
    }

    static void Responder(Dictionary<string, object> c, Dictionary<string, object> r)
    {
        r["n"] = c.ContainsKey("n") ? c["n"] : 0;
        lock (saida) { Console.Out.WriteLine(json.Serialize(r)); Console.Out.Flush(); }
    }

    static void Trabalhar()
    {
        foreach (var c in fila.GetConsumingEnumerable())
        {
            Dictionary<string, object> r;
            try { r = Fazer(c); }
            catch (Parado e) { r = new Dictionary<string, object> { { "parado", e.Message } }; }
            catch (Exception e) { r = new Dictionary<string, object> { { "erro", e.Message } }; }
            Responder(c, r);
        }
    }

    static string S(Dictionary<string, object> c, string k) { object v; return c.TryGetValue(k, out v) && v != null ? v.ToString() : ""; }
    static int I(Dictionary<string, object> c, string k, int d) { object v; return c.TryGetValue(k, out v) && v != null ? Convert.ToInt32(v) : d; }

    static string[] Lista(Dictionary<string, object> c, string k)
    {
        var l = new List<string>(); object v;
        if (c.TryGetValue(k, out v) && v is System.Collections.ArrayList) foreach (var x in (System.Collections.ArrayList)v) if (x != null && x.ToString().Trim().Length > 2) l.Add(Simples(x.ToString()));
        return l.ToArray();
    }
    // Sem acento e em minúsculas, para "Itaú" e "itau" serem a mesma coisa.
    static string Simples(string s)
    {
        var b = new StringBuilder();
        foreach (char ch in s.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD)) if (System.Globalization.CharUnicodeInfo.GetUnicodeCategory(ch) != System.Globalization.UnicodeCategory.NonSpacingMark) b.Append(ch);
        return b.ToString();
    }
    // Palavra inteira: "inter" bloqueia "Inter - Google Chrome", mas não "Internet".
    static bool Tem(string onde, string palavra)
    {
        for (int i = onde.IndexOf(palavra, StringComparison.Ordinal); i >= 0; i = onde.IndexOf(palavra, i + 1, StringComparison.Ordinal))
        {
            int f = i + palavra.Length;
            if ((i == 0 || !char.IsLetterOrDigit(onde[i - 1])) && (f == onde.Length || !char.IsLetterOrDigit(onde[f]))) return true;
        }
        return false;
    }
    // O Windows joga fora, sem avisar, o clique de um programa comum numa janela de administrador.
    [DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr p, uint acesso, out IntPtr ficha);
    [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr ficha, int qual, out int valor, int tam, out int voltou);
    [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint acesso, bool herda, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    static bool Elevado(int pid, bool semAcesso)
    {
        IntPtr p = OpenProcess(0x1000, false, pid), ficha; if (p == IntPtr.Zero) return false;
        try
        {
            if (!OpenProcessToken(p, 8, out ficha)) return semAcesso && Marshal.GetLastWin32Error() == 5;
            try { int v, n; return GetTokenInformation(ficha, 20, out v, 4, out n) && v != 0; } finally { CloseHandle(ficha); }
        }
        finally { CloseHandle(p); }
    }
    static bool DeAdministrador(uint pid) { try { return !Elevado(System.Diagnostics.Process.GetCurrentProcess().Id, false) && Elevado((int)pid, true); } catch { return false; } }
    static bool Bloqueada(IntPtr h)
    {
        if (bloqueados.Length == 0 || h == IntPtr.Zero) return false;
        string titulo = Simples(Titulo(h)), proc = Simples(Processo(Pid(h)));
        foreach (var b in bloqueados) if (proc == b || Tem(titulo, b)) return true;
        return false;
    }

    static Dictionary<string, object> Fazer(Dictionary<string, object> c)
    {
        var r = new Dictionary<string, object>();
        switch (S(c, "cmd"))
        {
            case "comecar": parar = false; ultima = null; if (c.ContainsKey("bloqueados")) bloqueados = Lista(c, "bloqueados"); if (!simular && I(c, "quieto", 0) == 0) Vestir(S(c, "cor")); break;
            case "terminar": ultima = null; Despir(); break;
            case "foto": return Foto(I(c, "largura", 1280), c.ContainsKey("cobrir") ? c["cobrir"] as System.Collections.ArrayList : null, I(c, "mouse", 0) == 1);
            case "ler": return Leitor.Ler(Convert.FromBase64String(S(c, "jpg")));
            case "janela": return Janela(I(c, "ignorar", 0), I(c, "max", 140));
            case "ativar": return Ativar(I(c, "ignorar", 0));
            case "area": return Area();
            case "janelas": return Janelas(I(c, "ignorar", 0));
            case "trazer": Trazer(new IntPtr(Convert.ToInt64(c["h"]))); break;
            case "gesto": Gesto(new IntPtr(Convert.ToInt64(c["h"])), S(c, "acao")); break;
            case "area_util": return AreaUtil(new IntPtr(Convert.ToInt64(c["h"])));
            case "por": Por(new IntPtr(Convert.ToInt64(c["h"])), I(c, "x", 0), I(c, "y", 0), I(c, "largura", 800), I(c, "altura", 600)); break;
            case "ponto": return Ponto(I(c, "x", 0), I(c, "y", 0));
            case "focado": return Focado();
            case "endereco": return Endereco();
            case "assentar": Assentar(I(c, "max", 1500)); break;
            case "clicar":
                Mover(I(c, "x", 0), I(c, "y", 0), I(c, "ms", 900));
                Clicar(S(c, "botao") == "direito", I(c, "vezes", 1));
                break;
            case "arrastar":
                Mover(I(c, "x", 0), I(c, "y", 0), 300); Arrastar(I(c, "x2", 0), I(c, "y2", 0), I(c, "ms", 600));
                break;
            case "ajustar": Mover(I(c, "x", 0), I(c, "y", 0), Math.Min(300, I(c, "ms", 300))); Liberada(); return Ajustar(I(c, "x", 0), I(c, "y", 0), Convert.ToDouble(c["valor"], System.Globalization.CultureInfo.InvariantCulture));
            case "mover": Mover(I(c, "x", 0), I(c, "y", 0), I(c, "ms", 900)); break;
            case "rolar": Retomar(); Liberada(); Guardar(); Rolar(I(c, "passos", -3)); break;
            case "escrever": Retomar(); Liberada(); Escrever(S(c, "texto"), I(c, "ritmo", 14)); break;
            case "tecla": Retomar(); Guardar(); Tecla(S(c, "combo")); break;
            case "jogo": if (c.ContainsKey("bloqueados")) bloqueados = Lista(c, "bloqueados"); return Cheia(I(c, "ignorar", 0));
            case "caixa": { RECT q; GetWindowRect(Alvo(I(c, "ignorar", 0)), out q); return new Dictionary<string, object> { { "l", q.L }, { "t", q.T }, { "w", q.R - q.L }, { "h", q.B - q.T } }; }
            case "gravar": Gravador.Ligar(I(c, "ignorar", 0), Lista(c, "bloqueados")); break;
            case "gravado": return Gravador.Ler(I(c, "max", 1000));
            case "gravar_fim": return Gravador.Desligar();
            // Só nos testes: um clique e um enter de mentira, sem tocar no mouse.
            case "gravar_teste": if (!simular) throw new Exception("só em teste"); if (S(c, "tecla") != "") Gravador.Apertou(S(c, "tecla")); else if (S(c, "botao") == "foco") Gravador.Focou(I(c, "x", 0), I(c, "y", 0)); else Gravador.Clicou(I(c, "x", 0), I(c, "y", 0), S(c, "botao") == "direito", true); break;
            default: throw new Exception("comando desconhecido");
        }
        return r;
    }

    // ---------- tela ----------
    static Dictionary<string, object> Foto(int largura, System.Collections.ArrayList cobrir, bool mouse)
    {
        int w = GetSystemMetrics(0), h = GetSystemMetrics(1);
        int nw = Math.Min(w, largura), nh = (int)Math.Round(h * (nw / (double)w));
        using (var menor = new Bitmap(nw, nh, PixelFormat.Format24bppRgb))
        using (var ms = new MemoryStream())
        {
            // O Windows já entrega a tela reduzida: copiar inteira e encolher aqui levava o triplo do tempo.
            using (var g = Graphics.FromImage(menor))
            {
                IntPtr para = g.GetHdc(), de = GetDC(IntPtr.Zero);
                SetStretchBltMode(para, 4);
                bool foi = StretchBlt(para, 0, 0, nw, nh, de, 0, 0, w, h, 0x00CC0020);
                ReleaseDC(IntPtr.Zero, de); g.ReleaseHdc(para);
                if (!foi) throw new Exception("não consegui fotografar a tela");
                g.ScaleTransform(nw / (float)w, nh / (float)h);
                Cobrir(g, cobrir);
                // No ao vivo ele diz "o que é isso aqui?" com o mouse em cima, e a foto não traz a seta.
                if (mouse) { POINT seta; GetCursorPos(out seta); using (var caneta = new Pen(Color.OrangeRed, 5)) g.DrawEllipse(caneta, seta.X - 24, seta.Y - 24, 48, 48); }
            }
            ImageCodecInfo jpg = null;
            foreach (var e in ImageCodecInfo.GetImageEncoders()) if (e.MimeType == "image/jpeg") jpg = e;
            var p = new EncoderParameters(1);
            p.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 80L);
            menor.Save(ms, jpg, p);
            return new Dictionary<string, object> { { "jpg", Convert.ToBase64String(ms.ToArray()) }, { "mini", Convert.ToBase64String(Mini(menor)) }, { "w", w }, { "h", h } };
        }
    }

    // Pinta de preto o que não pode sair do computador: programas bloqueados e campos com dados pessoais.
    static void Cobrir(Graphics g, System.Collections.ArrayList cobrir)
    {
        if (cobrir != null) foreach (System.Collections.ArrayList q in cobrir) g.FillRectangle(Brushes.Black, Convert.ToInt32(q[0]) - 2, Convert.ToInt32(q[1]) - 2, Convert.ToInt32(q[2]) + 4, Convert.ToInt32(q[3]) + 4);
        if (bloqueados.Length == 0) return;
        // De cima para baixo: o pedaço tapado por outra janela não precisa ser coberto.
        using (var porCima = new Region(Rectangle.Empty))
        {
            porCima.MakeEmpty();
            EnumWindows(delegate(IntPtr h, IntPtr p)
            {
                RECT r; int oculta;
                if (!IsWindowVisible(h) || IsIconic(h)) return true;
                DwmGetWindowAttribute(h, 14, out oculta, 4);
                if (oculta != 0 || !GetWindowRect(h, out r) || r.R <= r.L || r.B <= r.T) return true;
                var area = Rectangle.FromLTRB(r.L, r.T, r.R, r.B);
                if (Bloqueada(h)) { using (var parte = new Region(area)) { parte.Exclude(porCima); g.FillRegion(Brushes.Black, parte); } }
                // Camadas transparentes não escondem nada: não contam como quem tapa.
                if ((GetWindowLong(h, -20) & 0x00080020) == 0) porCima.Union(area);
                return true;
            }, IntPtr.Zero);
        }
    }

    // Miniatura em cinza, para saber se a tela mudou.
    static byte[] Mini(Bitmap b)
    {
        using (var m = new Bitmap(64, 36, PixelFormat.Format24bppRgb))
        {
            using (var g = Graphics.FromImage(m)) { g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.DrawImage(b, 0, 0, 64, 36); }
            var r = new byte[64 * 36];
            for (int y = 0; y < 36; y++) for (int x = 0; x < 64; x++) r[y * 64 + x] = m.GetPixel(x, y).G;
            return r;
        }
    }

    // Um retrato pequeno da janela da frente, para saber se ela mudou.
    static byte[] Amostra()
    {
        RECT r;
        if (!GetWindowRect(GetForegroundWindow(), out r) || r.R - r.L < 50 || r.B - r.T < 50) { r.L = 0; r.T = 0; r.R = GetSystemMetrics(0); r.B = GetSystemMetrics(1); }
        using (var b = new Bitmap(320, 180, PixelFormat.Format24bppRgb))
        {
            using (var g = Graphics.FromImage(b))
            {
                IntPtr para = g.GetHdc(), de = GetDC(IntPtr.Zero);
                StretchBlt(para, 0, 0, 320, 180, de, r.L, r.T, r.R - r.L, r.B - r.T, 0x00CC0020);
                ReleaseDC(IntPtr.Zero, de); g.ReleaseHdc(para);
            }
            return Mini(b);
        }
    }
    static bool Igual(byte[] a, byte[] b) { int n = 0; for (int i = 0; i < a.Length; i++) if (Math.Abs(a[i] - b[i]) > 10) n++; return n < 6; }

    // Como a janela estava logo antes do último clique ou tecla.
    static byte[] deAntes;
    static void Guardar() { deAntes = simular ? null : Amostra(); }

    // Espera a janela da frente parar de mudar. Quando já dá para ver o efeito do clique, bastam dois retratos
    // iguais; sem efeito à vista, dá 450 ms para o programa reagir. Vídeo nunca para, por isso o teto.
    static void Assentar(int max)
    {
        if (simular) return;
        var t = Stopwatch.StartNew();
        byte[] antes = null; int calmos = 0; bool mexeu = false;
        Thread.Sleep(60);
        while (t.ElapsedMilliseconds < max && (calmos < 2 || !mexeu && t.ElapsedMilliseconds < 450))
        {
            if (parar) throw new Parado("parar");
            byte[] agora = Amostra();
            if (deAntes != null && !Igual(agora, deAntes)) mexeu = true;
            calmos = antes != null && Igual(agora, antes) ? calmos + 1 : 0;
            antes = agora;
            Thread.Sleep(45);
        }
        deAntes = null;
    }

    static string Titulo(IntPtr h) { var s = new StringBuilder(300); GetWindowText(h, s, 300); return s.ToString(); }
    static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
    static string Processo(uint pid) { try { return Process.GetProcessById((int)pid).ProcessName; } catch { return ""; } }

    // A janela de cima que não é do Lume.
    // Barra de tarefas de outro programa: fica por cima de tudo e fora do Alt+Tab. Faz parte da tela, como a do Windows:
    // nunca é a janela da frente, nem algo que cobre o que ele quer.
    static readonly HashSet<string> barras = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "smooth", "RetroBar", "yasb", "zebar", "seelen-ui", "TranslucentTB", "Nexus", "RocketDock", "ObjectDock", "MyDockFinder" };
    static bool EhBarra(IntPtr h)
    {
        const int sempre = 0x08000088; // por cima, ferramenta e não ativável
        return h != IntPtr.Zero && ((GetWindowLong(h, -20) & sempre) == sempre || barras.Contains(Processo(Pid(h))));
    }

    static IntPtr Alvo(int ignorar)
    {
        var f = GetForegroundWindow();
        if (f != IntPtr.Zero && Pid(f) != ignorar && IsWindowVisible(f) && !EhBarra(f)) return f;
        IntPtr achada = IntPtr.Zero;
        EnumWindows(delegate(IntPtr h, IntPtr p)
        {
            RECT r; int oculta;
            if (!IsWindowVisible(h) || IsIconic(h) || Pid(h) == ignorar || Titulo(h) == "") return true;
            if ((GetWindowLong(h, -20) & 0x08000080) != 0) return true; // ferramenta ou não ativável
            DwmGetWindowAttribute(h, 14, out oculta, 4);
            if (oculta != 0 || !GetWindowRect(h, out r) || r.R - r.L < 120 || r.B - r.T < 80) return true;
            achada = h; return false;
        }, IntPtr.Zero);
        return achada;
    }

    static Dictionary<string, object> Ativar(int ignorar)
    {
        var h = Alvo(ignorar);
        if (h != IntPtr.Zero && !simular) SetForegroundWindow(h);
        return new Dictionary<string, object> { { "titulo", h == IntPtr.Zero ? "" : Titulo(h) } };
    }

    // As janelas abertas, como no Alt+Tab, da frente para trás.
    static Dictionary<string, object> Janelas(int ignorar)
    {
        var lista = new List<object>(); var f = GetForegroundWindow();
        EnumWindows(delegate(IntPtr h, IntPtr p)
        {
            int oculta; var t = Titulo(h);
            if (!IsWindowVisible(h) || t == "" || Pid(h) == ignorar || EhArea(h) || EhBarra(h) || (GetWindowLong(h, -20) & 0x08000080) != 0) return true;
            DwmGetWindowAttribute(h, 14, out oculta, 4);
            if (oculta != 0) return true;
            bool b = Bloqueada(h);
            lista.Add(new Dictionary<string, object> { { "h", h.ToInt64() }, { "titulo", b ? "" : t }, { "processo", Processo(Pid(h)) }, { "frente", h == f }, { "bloqueada", b } });
            return true;
        }, IntPtr.Zero);
        return new Dictionary<string, object> { { "janelas", lista } };
    }
    /** Minimizar, maximizar, restaurar ou fechar (o mesmo do X: quem tem coisa por salvar pergunta). */
    static void Gesto(IntPtr h, string acao)
    {
        if (Bloqueada(h)) throw new Exception("esse programa está bloqueado para o Lume");
        if (simular) return;
        if (acao == "fechar") { if (IsIconic(h)) ShowWindow(h, 9); PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); }
        else ShowWindow(h, acao == "minimizar" ? 6 : acao == "maximizar" ? 3 : 9);
        if (acao == "maximizar" || acao == "restaurar") Trazer(h);
    }
    static Dictionary<string, object> AreaUtil(IntPtr h)
    {
        var i = new MONITOR(); i.Tam = Marshal.SizeOf(i); GetMonitorInfo(MonitorFromWindow(h, 2), ref i);
        return new Dictionary<string, object> { { "x", i.Util.L }, { "y", i.Util.T }, { "largura", i.Util.R - i.Util.L }, { "altura", i.Util.B - i.Util.T } };
    }
    /** Põe a janela num lugar, contando a borda invisível do Windows, para uma encostar na outra. */
    static void Por(IntPtr h, int x, int y, int w, int a)
    {
        if (Bloqueada(h)) throw new Exception("esse programa está bloqueado para o Lume");
        if (simular) return;
        if (IsZoomed(h) || IsIconic(h)) { ShowWindow(h, 9); Thread.Sleep(120); }
        RECT r, v; GetWindowRect(h, out r);
        if (DwmCaixa(h, 9, out v, 16) == 0) { x -= v.L - r.L; y -= v.T - r.T; w += (v.L - r.L) + (r.R - v.R); a += (v.T - r.T) + (r.B - v.B); }
        Trazer(h); SetWindowPos(h, IntPtr.Zero, x, y, w, a, 0x0040);
    }
    static void Trazer(IntPtr h)
    {
        if (Bloqueada(h)) throw new Exception("esse programa está bloqueado para o Lume");
        if (simular) return;
        if (IsIconic(h)) ShowWindow(h, 9);
        for (int i = 0; i < 3 && GetForegroundWindow() != h; i++)
        {
            // O Windows só deixa trocar a janela da frente logo depois de uma tecla.
            if (i > 0) { keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); }
            SetForegroundWindow(h); Thread.Sleep(80);
        }
    }

    static readonly ControlType[] uteis = {
        ControlType.Button, ControlType.SplitButton, ControlType.Hyperlink, ControlType.MenuItem, ControlType.TabItem,
        ControlType.ListItem, ControlType.TreeItem, ControlType.CheckBox, ControlType.RadioButton, ControlType.ComboBox,
        ControlType.Edit, ControlType.Document, ControlType.Slider, ControlType.DataItem };

    // A janela da frente cobre o monitor, sem barra de título? E o cursor está escondido (partida em andamento)?
    static Dictionary<string, object> Cheia(int ignorar)
    {
        var h = Alvo(ignorar); var c = new CURSOR { Tam = Marshal.SizeOf(typeof(CURSOR)) };
        return new Dictionary<string, object> { { "cobre", Cobre(h) }, { "processo", Processo(Pid(h)) }, { "titulo", Bloqueada(h) ? "" : Titulo(h) }, { "preso", GetCursorInfo(ref c) && (c.F & 1) == 0 } };
    }

    static bool Cobre(IntPtr h)
    {
        RECT r; var m = new MONITOR { Tam = Marshal.SizeOf(typeof(MONITOR)) };
        return h != IntPtr.Zero && !EhBarra(h) && GetWindowRect(h, out r) && GetMonitorInfo(MonitorFromWindow(h, 2), ref m) && r.L <= m.Tudo.L && r.T <= m.Tudo.T && r.R >= m.Tudo.R && r.B >= m.Tudo.B
            && (GetWindowLong(h, -16) & 0x00C00000) != 0x00C00000 && !IsZoomed(h);
    }

    // Para o modo jogo: estado do Windows, cobre o monitor?, programa e desde quando está aberto.
    static string NaFrente()
    {
        int s; if (SHQueryUserNotificationState(out s) != 0) s = 0;
        var h = GetForegroundWindow(); string nome = ""; long ini = 0;
        try { var p = Process.GetProcessById((int)Pid(h)); nome = p.ProcessName; ini = (long)(p.StartTime.ToUniversalTime() - new DateTime(1970, 1, 1)).TotalMilliseconds; } catch { }
        return s + "\t" + Cobre(h) + "\t" + nome + "\t" + ini;
    }

    static readonly System.Collections.Concurrent.ConcurrentDictionary<IntPtr, int> contados = new System.Collections.Concurrent.ConcurrentDictionary<IntPtr, int>();
    static Dictionary<string, object> Janela(int ignorar, int max)
    {
        var h = Alvo(ignorar);
        var lista = new List<object>();
        var r = new Dictionary<string, object> { { "titulo", "" }, { "processo", "" }, { "elementos", lista }, { "tela", new Dictionary<string, object> { { "w", GetSystemMetrics(0) }, { "h", GetSystemMetrics(1) } } } };
        // Sem janela na frente, o que está à vista são os ícones da Área de Trabalho.
        if (h == IntPtr.Zero || EhArea(h))
        {
            r["titulo"] = r["processo"] = "Área de Trabalho"; r["area"] = true;
            r["elementos"] = Area()["elementos"];
            return r;
        }
        if (Bloqueada(h)) { r["bloqueada"] = true; r["processo"] = Processo(Pid(h)); return r; }
        r["titulo"] = Titulo(h); r["processo"] = Processo(Pid(h));
        if (DeAdministrador(Pid(h))) r["administrador"] = true;
        // Alguns programas demoram ou travam ao responder; depois de 4 s segue só com a imagem.
        var achados = new List<object>();
        var t = new Thread(delegate()
        {
            try
            {
                for (int volta = 0; volta < 2; volta++)
                {
                    LerControles(h, max, true, achados);
                    int antes; bool vazia = achados.Count <= 6, jaEra = contados.TryGetValue(h, out antes) && antes <= 6;
                    contados[h] = achados.Count;
                    // Chrome e Electron só montam a lista depois do primeiro pedido. Numa janela que já era assim, não adianta esperar de novo.
                    if (!vazia || jaEra || volta == 1) break;
                    Thread.Sleep(400);
                    lock (achados) achados.Clear();
                }
            }
            catch { }
        }) { IsBackground = true };
        t.Start(); t.Join(4000);
        lock (achados) lista.AddRange(achados);
        return r;
    }

    static bool EhArea(IntPtr h) { var s = new StringBuilder(100); GetClassName(h, s, 100); return s.ToString() == "Progman" || s.ToString() == "WorkerW"; }

    // Os ícones da Área de Trabalho, mesmo com janelas por cima, e se cada um está coberto.
    static Dictionary<string, object> Area()
    {
        IntPtr dona = IntPtr.Zero;
        EnumWindows(delegate(IntPtr h, IntPtr p) { var v = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null); if (v == IntPtr.Zero) return true; dona = v; return false; }, IntPtr.Zero);
        var achados = new List<object>();
        if (dona != IntPtr.Zero)
        {
            var t = new Thread(delegate() { try { LerControles(dona, 200, false, achados); } catch { } }) { IsBackground = true };
            t.Start(); t.Join(4000);
        }
        var lista = new List<object>();
        lock (achados) lista.AddRange(achados);
        foreach (Dictionary<string, object> e in lista)
        {
            e["coberto"] = !EhArea(GetAncestor(WindowFromPoint(new POINT { X = (int)e["x"], Y = (int)e["y"] }), 2));
        }
        return new Dictionary<string, object> { { "elementos", lista } };
    }

    static void LerControles(IntPtr h, int max, bool comTextos, List<object> sai)
    {
        var tipos = new Condition[uteis.Length + (comTextos ? 1 : 0)];
        if (comTextos) tipos[uteis.Length] = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text);
        int textos = 0;
        for (int i = 0; i < uteis.Length; i++) tipos[i] = new PropertyCondition(AutomationElement.ControlTypeProperty, uteis[i]);
        var cond = new AndCondition(new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new OrCondition(tipos));
        var cache = new CacheRequest();
        cache.Add(AutomationElement.NameProperty); cache.Add(AutomationElement.HelpTextProperty); cache.Add(AutomationElement.ControlTypeProperty);
        cache.Add(AutomationElement.BoundingRectangleProperty); cache.Add(AutomationElement.HasKeyboardFocusProperty);
        cache.Add(AutomationElement.IsPasswordProperty); cache.Add(AutomationElement.IsEnabledProperty);
        cache.Add(ValuePattern.Pattern); cache.Add(ValuePattern.ValueProperty);
        cache.Add(RangeValuePattern.Pattern); cache.Add(RangeValuePattern.ValueProperty); cache.Add(RangeValuePattern.MinimumProperty); cache.Add(RangeValuePattern.MaximumProperty);
        cache.Add(TogglePattern.Pattern); cache.Add(TogglePattern.ToggleStateProperty);
        cache.Add(SelectionItemPattern.Pattern); cache.Add(SelectionItemPattern.IsSelectedProperty);
        AutomationElementCollection todos;
        using (cache.Activate()) todos = AutomationElement.FromHandle(h).FindAll(TreeScope.Descendants, cond);
        int w = GetSystemMetrics(0), a = GetSystemMetrics(1);
        int conta = 0, mudos = 0;
        foreach (AutomationElement e in todos)
        {
            var b = e.Cached.BoundingRectangle;
            if (b.IsEmpty || b.Width < 4 || b.Height < 4) continue;
            int x = (int)(b.X + b.Width / 2), y = (int)(b.Y + b.Height / 2);
            if (x < 0 || y < 0 || x >= w || y >= a) continue;
            string nome = (e.Cached.Name ?? "").Replace('\n', ' ').Replace('\r', ' ').Trim();
            string tipo = e.Cached.ControlType.ProgrammaticName.Replace("ControlType.", "");
            if (nome == "") nome = (e.Cached.HelpText ?? "").Replace('\n', ' ').Replace('\r', ' ').Trim();
            // Botão só de desenho: entra com o lugar, para dar para pedir "a engrenagem no alto".
            if (nome == "" && (tipo == "Button" || tipo == "Hyperlink") && comTextos && b.Width >= 14 && b.Height >= 14 && b.Width <= 160 && b.Height <= 160 && ++mudos <= 20) nome = "botão sem nome";
            if (nome == "" && tipo != "Edit" && tipo != "ComboBox") continue;
            bool texto = tipo == "Text";
            if (texto && (nome.Length < 3 || ++textos > 60)) continue;
            if (nome.Length > 70) nome = nome.Substring(0, 70);
            string valor = "", estado = ""; object pat;
            try
            {
                if ((tipo == "Edit" || tipo == "ComboBox") && !e.Cached.IsPassword && e.TryGetCachedPattern(ValuePattern.Pattern, out pat)) valor = (((ValuePattern)pat).Cached.Value ?? "").Replace('\n', ' ').Replace('\r', ' ');
                if (tipo == "Slider" && e.TryGetCachedPattern(RangeValuePattern.Pattern, out pat)) { var f = ((RangeValuePattern)pat).Cached; valor = Barra(f.Value, f.Minimum, f.Maximum); }
                if (e.TryGetCachedPattern(TogglePattern.Pattern, out pat)) estado = ((TogglePattern)pat).Cached.ToggleState == ToggleState.On ? "marcado" : "desmarcado";
                else if (e.TryGetCachedPattern(SelectionItemPattern.Pattern, out pat) && ((SelectionItemPattern)pat).Cached.IsSelected) estado = "selecionado";
            }
            catch { }
            if (!e.Cached.IsEnabled) estado = "desativado";
            if (valor.Length > 80) valor = valor.Substring(0, 80);
            lock (sai)
            {
                sai.Add(new Dictionary<string, object> { { "id", texto ? 0 : ++conta }, { "tipo", tipo }, { "nome", nome }, { "valor", valor }, { "estado", estado }, { "x", x }, { "y", y },
                    { "l", (int)b.X }, { "t", (int)b.Y }, { "w", (int)b.Width }, { "h", (int)b.Height }, { "foco", e.Cached.HasKeyboardFocus }, { "senha", e.Cached.IsPassword } });
                if (conta >= max) return;
            }
        }
    }

    static string Barra(double v, double min, double max)
    {
        var c = System.Globalization.CultureInfo.InvariantCulture;
        return Math.Round(v, 2).ToString(c) + " de " + Math.Round(min, 2).ToString(c) + " a " + Math.Round(max, 2).ToString(c);
    }

    // Põe uma barra de ajuste (volume, brilho, velocidade) num número. Sobe do ponto até a barra: o meio dela pode ser o botão que corre.
    static Dictionary<string, object> Ajustar(int x, int y, double valor)
    {
        string ficou = null, erro = "não achei a barra nesse lugar";
        var t = new Thread(delegate()
        {
            try
            {
                var e = AutomationElement.FromPoint(new System.Windows.Point(x, y)); object pat;
                for (int i = 0; i < 4 && e != null; i++, e = TreeWalker.ControlViewWalker.GetParent(e))
                {
                    if (!e.TryGetCurrentPattern(RangeValuePattern.Pattern, out pat)) continue;
                    var r = (RangeValuePattern)pat;
                    if (r.Current.IsReadOnly) { erro = "essa barra só mostra, não dá para mexer nela"; return; }
                    r.SetValue(Math.Max(r.Current.Minimum, Math.Min(r.Current.Maximum, valor)));
                    Thread.Sleep(120); ficou = Barra(r.Current.Value, r.Current.Minimum, r.Current.Maximum);
                    return;
                }
            }
            catch (Exception ex) { erro = "a barra não aceitou: " + ex.Message; }
        }) { IsBackground = true };
        t.Start(); t.Join(2500);
        if (ficou == null) throw new Exception(erro + ". Clique nela e use as setas left e right");
        return new Dictionary<string, object> { { "valor", ficou } };
    }

    // O nome do que está debaixo do ponto, subindo até o botão ou link que o contém.
    static Dictionary<string, object> Ponto(int x, int y)
    {
        var dona = GetAncestor(WindowFromPoint(new POINT { X = x, Y = y }), 2);
        if (Bloqueada(dona)) return new Dictionary<string, object> { { "nome", "" }, { "area", false }, { "bloqueada", true } };
        var r = new Dictionary<string, object> { { "nome", "" }, { "area", EhArea(dona) } };
        var t = new Thread(delegate()
        {
            try
            {
                var e = AutomationElement.FromPoint(new System.Windows.Point(x, y));
                var nomes = new List<string>();
                for (int i = 0; i < 4 && e != null; i++)
                {
                    var tipo = e.Current.ControlType;
                    if (tipo == ControlType.Window || tipo == ControlType.Pane || tipo == ControlType.Document) break;
                    if (!string.IsNullOrEmpty(e.Current.Name)) nomes.Add(e.Current.Name);
                    if (tipo == ControlType.Button || tipo == ControlType.Hyperlink || tipo == ControlType.MenuItem) break;
                    e = TreeWalker.ControlViewWalker.GetParent(e);
                }
                string junto = string.Join(" | ", nomes.ToArray());
                lock (r) r["nome"] = junto.Length > 200 ? junto.Substring(0, 200) : junto;
            }
            catch { }
        }) { IsBackground = true };
        t.Start(); t.Join(1500);
        lock (r) return new Dictionary<string, object>(r);
    }

    // O endereço da página onde está o campo com o cursor. Vem do documento, não da barra: a barra pode estar sendo editada.
    static Dictionary<string, object> Endereco()
    {
        var r = new Dictionary<string, object> { { "url", "" }, { "urls", new List<string>() }, { "processo", Processo(Pid(GetForegroundWindow())) } };
        var t = new Thread(delegate()
        {
            try
            {
                var e = AutomationElement.FocusedElement;
                for (int i = 0; i < 60 && e != null; i++)
                {
                    object pat;
                    if (e.Current.ControlType == ControlType.Document && e.TryGetCurrentPattern(ValuePattern.Pattern, out pat))
                    {
                        string u = ((ValuePattern)pat).Current.Value ?? "";
                        if (u.IndexOf("://", StringComparison.Ordinal) > 0) { u = u.Length > 500 ? u.Substring(0, 500) : u; lock (r) { if ((string)r["url"] == "") r["url"] = u; ((List<string>)r["urls"]).Add(u); } }
                    }
                    e = TreeWalker.RawViewWalker.GetParent(e);
                }
            }
            catch { }
        }) { IsBackground = true };
        t.Start(); t.Join(1500);
        lock (r) return new Dictionary<string, object>(r);
    }

    static Dictionary<string, object> Focado()
    {
        // O teclado foi parar na barra: volta para a janela em que ele estava.
        if (EhBarra(GetForegroundWindow())) { var v = Alvo(0); if (v != IntPtr.Zero && !simular) { SetForegroundWindow(v); Thread.Sleep(80); } }
        if (Bloqueada(GetForegroundWindow())) return new Dictionary<string, object> { { "nome", "" }, { "tipo", "" }, { "senha", false }, { "processo", "" }, { "titulo", "" }, { "bloqueada", true } };
        var r = new Dictionary<string, object> { { "nome", "" }, { "tipo", "" }, { "senha", false }, { "processo", Processo(Pid(GetForegroundWindow())) }, { "titulo", Titulo(GetForegroundWindow()) } };
        var t = new Thread(delegate()
        {
            try
            {
                var e = AutomationElement.FocusedElement.Current;
                lock (r) { r["nome"] = e.Name ?? ""; r["tipo"] = e.ControlType.ProgrammaticName.Replace("ControlType.", ""); r["senha"] = e.IsPassword; }
            }
            catch { }
        }) { IsBackground = true };
        t.Start(); t.Join(1500);
        lock (r) return new Dictionary<string, object>(r);
    }

    // ---------- cursor ----------
    static readonly uint[] formas = { 32512, 32513, 32514, 32515, 32642, 32643, 32644, 32645, 32646, 32648, 32649, 32650 };

    static void Vestir(string cor)
    {
        Color c; try { c = ColorTranslator.FromHtml(cor); } catch { c = Color.FromArgb(255, 45, 149); }
        float z = GetDpiForSystem() / 96f; // acompanha o tamanho do cursor em telas ampliadas
        int lado = (int)(64 * z);
        using (var b = new Bitmap(lado, lado, PixelFormat.Format32bppArgb))
        {
            using (var g = Graphics.FromImage(b))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.ScaleTransform(z, z);
                for (int i = 9; i >= 1; i--) using (var brilho = new SolidBrush(Color.FromArgb(14, c))) g.FillEllipse(brilho, 20 - i * 2, 22 - i * 2, i * 4, i * 4);
                var seta = new[] { new PointF(6, 6), new PointF(46, 23), new PointF(28, 29), new PointF(21, 47) };
                using (var tinta = new LinearGradientBrush(new Point(4, 4), new Point(48, 48), ControlPaintClaro(c), c)) g.FillPolygon(tinta, seta);
                using (var borda = new Pen(Color.White, 2.6f) { LineJoin = LineJoin.Round }) g.DrawPolygon(borda, seta);
            }
            IntPtr h = b.GetHicon();
            ICONINFO info; GetIconInfo(h, out info);
            info.fIcon = false; info.xHotspot = info.yHotspot = (int)(6 * z);
            IntPtr cur = CreateIconIndirect(ref info);
            foreach (var id in formas) SetSystemCursor(CopyIcon(cur), id); // o Windows fica dono de cada cópia
            DestroyIcon(cur); DestroyIcon(h); DeleteObject(info.hbmColor); DeleteObject(info.hbmMask);
        }
    }
    static Color ControlPaintClaro(Color c) { return Color.FromArgb((c.R + 255) / 2, (c.G + 255) / 2, (c.B + 255) / 2); }

    static void Despir()
    {
        if (simular) return;
        SystemParametersInfo(0x57, 0, IntPtr.Zero, 0); // recarrega os cursores escolhidos no Windows
    }

    static void Liberada() { if (Bloqueada(GetForegroundWindow())) throw new Exception("esse programa está bloqueado para o Lume"); }

    static void Vigiar()
    {
        if (parar) throw new Parado("parar");
        if (ultima == null || simular) return;
        POINT p; GetCursorPos(out p);
        int folga = 20 * GetDpiForSystem() / 96;
        if (Math.Abs(p.X - ultima.Value.X) > folga || Math.Abs(p.Y - ultima.Value.Y) > folga) throw new Parado("mouse");
    }

    // Entre um passo e outro: esbarrão curto, com o mouse já parado, não interrompe. Mexer de verdade, sim.
    static void Retomar()
    {
        if (ultima != null && !simular && !parar)
        {
            POINT a, b; GetCursorPos(out a);
            int perto = 160 * GetDpiForSystem() / 96;
            if (Math.Abs(a.X - ultima.Value.X) <= perto && Math.Abs(a.Y - ultima.Value.Y) <= perto && (a.X != ultima.Value.X || a.Y != ultima.Value.Y))
            {
                Thread.Sleep(300); GetCursorPos(out b);
                if (a.X == b.X && a.Y == b.Y) ultima = b;
            }
        }
        Vigiar();
    }

    static void Mover(int x, int y, int ms)
    {
        Retomar();
        POINT p; GetCursorPos(out p);
        if (simular && ultima != null) p = ultima.Value;
        // Já foi levado até aqui enquanto o cérebro terminava de responder.
        if (Math.Abs(p.X - x) < 4 && Math.Abs(p.Y - y) < 4) { ultima = p; return; }
        foreach (var q in Caminho(p, x, y, ms))
        {
            if (simular) { ultima = q; if (parar) throw new Parado("parar"); continue; }
            SetCursorPos(q.X, q.Y); ultima = q;
            Thread.Sleep(8);
            Vigiar();
        }
    }

    // Uma curva leve, devagar no começo e no fim.
    static List<POINT> Caminho(POINT p, int x, int y, int ms)
    {
        var l = new List<POINT>();
        double dx = x - p.X, dy = y - p.Y, dist = Math.Sqrt(dx * dx + dy * dy);
        int n = Math.Max(12, ms / 9);
        double arco = Math.Min(60, dist * 0.08);
        for (int i = 1; i <= n; i++)
        {
            double t = i / (double)n, s = t * t * t * (t * (6 * t - 15) + 10), k = Math.Sin(Math.PI * s) * arco;
            double nx = dist > 0 ? -dy / dist : 0, ny = dist > 0 ? dx / dist : 0;
            l.Add(new POINT { X = (int)Math.Round(p.X + dx * s + nx * k), Y = (int)Math.Round(p.Y + dy * s + ny * k) });
        }
        return l;
    }

    static void Mandar(params INPUT[] i) { if (!simular && SendInput((uint)i.Length, i, Marshal.SizeOf(typeof(INPUT))) != i.Length) throw new Exception("o Windows bloqueou a ação (a janela pode ser de administrador)"); }
    static INPUT Mouse(int f, int dado) { var i = new INPUT { type = 0 }; i.u.mi.dwFlags = f; i.u.mi.mouseData = dado; return i; }
    static INPUT Tec(ushort vk, bool sobe) { var i = new INPUT { type = 1 }; i.u.ki.vk = vk; i.u.ki.flags = (sobe ? 2 : 0) | (vk >= 0x21 && vk <= 0x2E || vk == 0x5B ? 1 : 0); return i; }
    static INPUT Letra(char ch, bool sobe) { var i = new INPUT { type = 1 }; i.u.ki.scan = ch; i.u.ki.flags = 4 | (sobe ? 2 : 0); return i; }

    static void Clicar(bool direito, int vezes)
    {
        Thread.Sleep(simular ? 0 : 90);
        Vigiar();
        Guardar();
        POINT onde; GetCursorPos(out onde);
        if (!simular && Bloqueada(GetAncestor(WindowFromPoint(onde), 2))) throw new Exception("esse programa está bloqueado para o Lume");
        for (int i = 0; i < vezes; i++)
        {
            Mandar(Mouse(direito ? 8 : 2, 0)); Thread.Sleep(45);
            Mandar(Mouse(direito ? 16 : 4, 0)); Thread.Sleep(70);
        }
    }

    // Solta o botão mesmo se ele parar no meio do caminho.
    static void Arrastar(int x, int y, int ms)
    {
        Thread.Sleep(simular ? 0 : 120); Vigiar(); Liberada();
        POINT onde; GetCursorPos(out onde);
        if (!simular && Bloqueada(GetAncestor(WindowFromPoint(onde), 2))) throw new Exception("esse programa está bloqueado para o Lume");
        Mandar(Mouse(2, 0));
        try { Thread.Sleep(simular ? 0 : 90); Mover(x, y, ms); Thread.Sleep(simular ? 0 : 90); } finally { Mandar(Mouse(4, 0)); }
    }

    static void Rolar(int passos)
    {
        for (int i = 0; i < Math.Abs(passos); i++) { Vigiar(); Mandar(Mouse(0x800, passos > 0 ? 120 : -120)); Thread.Sleep(60); }
    }

    static void Escrever(string texto, int ritmo)
    {
        foreach (char ch in texto.Replace("\r", ""))
        {
            Vigiar();
            // Quebra de linha com Shift, para não enviar a mensagem num chat.
            if (ch == '\n') Mandar(Tec(0x10, false), Tec(0x0D, false), Tec(0x0D, true), Tec(0x10, true));
            else Mandar(Letra(ch, false), Letra(ch, true));
            Thread.Sleep(simular ? 0 : ritmo);
        }
    }

    static readonly Dictionary<string, int> teclas = new Dictionary<string, int> {
        {"printscreen",0x2C},{"ctrl",0x11},{"shift",0x10},{"alt",0x12},{"win",0x5B},{"enter",0x0D},{"esc",0x1B},{"tab",9},{"espaco",0x20},{"space",0x20},
        {"backspace",8},{"delete",0x2E},{"home",0x24},{"end",0x23},{"pageup",0x21},{"pagedown",0x22},
        {"cima",0x26},{"baixo",0x28},{"esquerda",0x25},{"direita",0x27},{"up",0x26},{"down",0x28},{"left",0x25},{"right",0x27},{"mais",0xBB},{"menos",0xBD},{"ponto",0xBE} };

    static void Tecla(string combo)
    {
        var vks = new List<ushort>();
        foreach (var parte in combo.ToLowerInvariant().Replace(" ", "").Split('+'))
        {
            int v, f;
            if (teclas.TryGetValue(parte, out v)) vks.Add((ushort)v);
            else if (parte.Length == 1 && (parte[0] >= 'a' && parte[0] <= 'z' || parte[0] >= '0' && parte[0] <= '9')) vks.Add(char.ToUpperInvariant(parte[0]));
            else if (parte.StartsWith("f") && int.TryParse(parte.Substring(1), out f) && f >= 1 && f <= 12) vks.Add((ushort)(0x6F + f));
            else throw new Exception("tecla desconhecida: " + parte);
        }
        var l = new List<INPUT>();
        foreach (var v in vks) l.Add(Tec(v, false));
        for (int i = vks.Count - 1; i >= 0; i--) l.Add(Tec(vks[i], true));
        Mandar(l.ToArray());
    }

    // ---------- ensinar ----------
    // Vê o que a pessoa faz: cliques, pelo nome do botão, e o texto do campo quando ela sai dele. As letras
    // digitadas nunca são lidas; do teclado, só enter, esc, F2, F5, delete e atalhos com Ctrl.
    static class Gravador
    {
        [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
        static readonly List<object> eventos = new List<object>();
        static readonly object trava = new object();
        static volatile bool ligado; static int dono; static bool avisou;
        static readonly Stopwatch relogio = Stopwatch.StartNew();

        // O que está debaixo do cursor, lido enquanto ele chega: o clique pode fechar o menu antes da leitura.
        sealed class Olhado { public RECT Caixa; public Dictionary<string, object> Dados; public long Em; public bool Senha; }
        static Olhado olhado;
        // O campo com o cursor e o que ele tinha ao ganhar o foco.
        static AutomationElement campo; static int[] idCampo; static string antes = "", nomeCampo = "", procCampo = ""; static bool senha;

        internal static void Ligar(int ignorar, string[] bloq)
        {
            Desligar(); dono = ignorar; bloqueados = bloq; avisou = false; olhado = null; campo = null; idCampo = null;
            lock (eventos) eventos.Clear();
            ligado = true;
            if (!simular) Rodar(Botoes); 
            Rodar(Olhar); Rodar(Focos);
        }
        static void Rodar(ThreadStart f) { var t = new Thread(delegate() { f(); }) { IsBackground = true }; t.SetApartmentState(ApartmentState.MTA); t.Start(); }
        internal static Dictionary<string, object> Desligar()
        {
            if (ligado) { SairDoCampo(); ligado = false; }
            return Ler(0);
        }
        internal static Dictionary<string, object> Ler(int max)
        {
            var t = Stopwatch.StartNew();
            while (ligado && !parar && t.ElapsedMilliseconds < max) { lock (eventos) if (eventos.Count > 0) break; Thread.Sleep(40); }
            lock (eventos) { var r = new Dictionary<string, object> { { "eventos", new List<object>(eventos) } }; eventos.Clear(); return r; }
        }
        static void Anotar(Dictionary<string, object> e) { e["em"] = relogio.ElapsedMilliseconds; lock (eventos) if (eventos.Count < 400) eventos.Add(e); }

        static void Botoes()
        {
            bool esq = true, dir = true; var teclas = new Dictionary<int, bool>(); // o que já estava apertado não conta
            while (ligado && !parar)
            {
                bool e = GetAsyncKeyState(1) < 0, d = GetAsyncKeyState(2) < 0; POINT p; GetCursorPos(out p);
                if (e && !esq) Clicou(p.X, p.Y, false, false);
                if (d && !dir) Clicou(p.X, p.Y, true, false);
                esq = e; dir = d;
                foreach (var k in Olhadas) Borda(k.Key, k.Value, teclas);
                if (GetAsyncKeyState(0x11) < 0 && GetAsyncKeyState(0x12) >= 0) for (int v = 'A'; v <= 'Z'; v++) Borda(v, "ctrl+" + char.ToLowerInvariant((char)v), teclas);
                else for (int v = 'A'; v <= 'Z'; v++) teclas[v] = true;
                Thread.Sleep(8);
            }
        }
        static readonly Dictionary<int, string> Olhadas = new Dictionary<int, string> { { 0x0D, "enter" }, { 0x1B, "esc" }, { 0x71, "f2" }, { 0x74, "f5" }, { 0x2E, "delete" } };
        static void Borda(int vk, string nome, Dictionary<int, bool> t)
        {
            bool a = GetAsyncKeyState(vk) < 0, era; if (!t.TryGetValue(vk, out era)) era = true;
            if (a && !era) Apertou(nome);
            t[vk] = a;
        }

        // Dono da janela debaixo do ponto. Nulo: é do próprio app ou de um programa bloqueado.
        static IntPtr? Dona(int x, int y)
        {
            var h = GetAncestor(WindowFromPoint(new POINT { X = x, Y = y }), 2);
            if (h == IntPtr.Zero || Pid(h) == dono) return null;
            if (Bloqueada(h)) { if (!avisou) { avisou = true; Anotar(new Dictionary<string, object> { { "que", "pulou" } }); } return null; }
            return h;
        }
        static Olhado LerPonto(int x, int y)
        {
            var dona = Dona(x, y); if (dona == null) return null;
            var classe = new StringBuilder(100); GetClassName(dona.Value, classe, 100);
            var d = new Dictionary<string, object> { { "nome", "" }, { "tipo", "" }, { "processo", Processo(Pid(dona.Value)) }, { "area", EhArea(dona.Value) }, { "barra", classe.ToString().StartsWith("Shell_") && classe.ToString().EndsWith("TrayWnd") } };
            RECT j; GetWindowRect(dona.Value, out j);
            var r = new Olhado { Dados = d, Em = relogio.ElapsedMilliseconds, Caixa = new RECT { L = x - 3, T = y - 3, R = x + 3, B = y + 3 } };
            if (j.R > j.L && j.B > j.T) { d["rx"] = (x - j.L) / (double)(j.R - j.L); d["ry"] = (y - j.T) / (double)(j.B - j.T); }
            try
            {
                var e = AutomationElement.FromPoint(new System.Windows.Point(x, y)); string nome = "", tipo = "";
                for (int i = 0; i < 5 && e != null; i++)
                {
                    var c = e.Current; var t = c.ControlType;
                    if (t == ControlType.Window || t == ControlType.Pane && i > 0 || t == ControlType.Document) break;
                    bool util = Array.IndexOf(uteis, t) >= 0;
                    if (nome == "" && !string.IsNullOrEmpty(c.Name) || util && !string.IsNullOrEmpty(c.Name)) nome = c.Name;
                    if (util || i == 0)
                    {
                        tipo = t.ProgrammaticName.Replace("ControlType.", ""); r.Senha = c.IsPassword; var b = c.BoundingRectangle;
                        if (!b.IsEmpty && b.Width < 900 && b.Height < 400) r.Caixa = new RECT { L = (int)b.Left, T = (int)b.Top, R = (int)b.Right, B = (int)b.Bottom };
                    }
                    if (util) break;
                    e = TreeWalker.ControlViewWalker.GetParent(e);
                }
                nome = nome.Replace('\n', ' ').Replace('\r', ' ').Trim();
                d["nome"] = nome.Length > 90 ? nome.Substring(0, 90) : nome; d["tipo"] = tipo;
            }
            catch { }
            return r;
        }
        static bool Dentro(RECT q, int x, int y) { return x >= q.L && x <= q.R && y >= q.T && y <= q.B; }
        static void Olhar()
        {
            POINT antes; GetCursorPos(out antes);
            while (ligado && !parar)
            {
                Thread.Sleep(45);
                if (simular) continue;
                POINT p; GetCursorPos(out p); bool parado = Math.Abs(p.X - antes.X) + Math.Abs(p.Y - antes.Y) < 4; antes = p;
                var o = olhado;
                if (!parado || o != null && Dentro(o.Caixa, p.X, p.Y) && relogio.ElapsedMilliseconds - o.Em < 700) continue;
                olhado = LerPonto(p.X, p.Y);
            }
        }
        internal static void Clicou(int x, int y, bool direito, bool agora)
        {
            if (!ligado) return;
            var o = olhado;
            if (agora || o == null || !Dentro(o.Caixa, x, y) || relogio.ElapsedMilliseconds - o.Em > 2500)
            {
                o = null; var t = new Thread(delegate() { o = LerPonto(x, y); }) { IsBackground = true }; t.Start(); t.Join(700);
            }
            if (Dona(x, y) == null && o == null) return;
            SairDoCampo();
            if (o == null) return;
            var d = new Dictionary<string, object>(o.Dados); d["que"] = "clique"; d["botao"] = direito ? "direito" : "esquerdo"; d["x"] = x; d["y"] = y;
            Anotar(d); olhado = null;
        }
        internal static void Apertou(string tecla)
        {
            if (!ligado) return;
            var f = GetForegroundWindow(); if (Pid(f) == dono || Bloqueada(f)) return;
            if (tecla != "esc") SairDoCampo();
            Anotar(new Dictionary<string, object> { { "que", "tecla" }, { "tecla", tecla }, { "processo", Processo(Pid(f)) } });
        }

        static string Valor(AutomationElement e)
        {
            object p; string v = "";
            if (e.TryGetCurrentPattern(ValuePattern.Pattern, out p)) v = ((ValuePattern)p).Current.Value ?? "";
            else if (e.TryGetCurrentPattern(TextPattern.Pattern, out p)) v = ((TextPattern)p).DocumentRange.GetText(1500) ?? "";
            return v.Length > 1500 ? v.Substring(0, 1500) : v;
        }
        static void SairDoCampo()
        {
            lock (trava)
            {
                var e = campo; if (e == null) return;
                campo = null; idCampo = null;
                try
                {
                    var d = new Dictionary<string, object> { { "que", senha ? "senha" : "texto" }, { "nome", nomeCampo }, { "processo", procCampo } };
                    if (senha) { Anotar(d); return; }
                    var v = Valor(e); if (v == antes || v.Trim() == "") return;
                    // Documento que já tinha texto: guarda só o que ele acrescentou no fim.
                    d["valor"] = antes.Length > 40 && v.StartsWith(antes.TrimEnd()) ? v.Substring(antes.TrimEnd().Length).TrimStart() : v; Anotar(d);
                }
                catch { }
            }
        }
        internal static void Focou(int x, int y) { var e = AutomationElement.FromPoint(new System.Windows.Point(x, y)); SairDoCampo(); lock (trava) { senha = e.Current.IsPassword; antes = senha ? "" : Valor(e); nomeCampo = e.Current.Name ?? ""; campo = e; idCampo = e.GetRuntimeId(); } }
        static void Focos()
        {
            while (ligado && !parar && !simular)
            {
                try
                {
                    var f = GetForegroundWindow();
                    if (f != IntPtr.Zero && Pid(f) != dono && !Bloqueada(f))
                    {
                        var e = AutomationElement.FocusedElement; var c = e.Current; var id = e.GetRuntimeId(); var t = c.ControlType;
                        bool edita = t == ControlType.Edit || t == ControlType.ComboBox || t == ControlType.Document && !c.Name.StartsWith("http");
                        if (edita && t == ControlType.Document) { object p; edita = e.TryGetCurrentPattern(TextPattern.Pattern, out p) && !(e.TryGetCurrentPattern(ValuePattern.Pattern, out p) && ((ValuePattern)p).Current.IsReadOnly); }
                        if (idCampo == null || !Mesmo(id, idCampo))
                        {
                            SairDoCampo();
                            if (edita) lock (trava) { senha = c.IsPassword; antes = senha ? "" : Valor(e); nomeCampo = (c.Name ?? "").Length > 90 ? c.Name.Substring(0, 90) : c.Name ?? ""; procCampo = Processo(Pid(f)); campo = e; idCampo = id; }
                        }
                    }
                }
                catch { }
                Thread.Sleep(180);
            }
        }
        static bool Mesmo(int[] a, int[] b) { if (a.Length != b.Length) return false; for (int i = 0; i < a.Length; i++) if (a[i] != b[i]) return false; return true; }
    }
}
