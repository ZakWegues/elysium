using System;
using System.Collections.Generic;
using System.Runtime.CompilerServices;
using System.Threading;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

// Lê o texto de uma foto com o leitor que já vem no Windows (26/12): na hora, sem internet e sem IA.
// Fica num arquivo só dele: se o Windows não tiver o leitor, só este comando falha.
static class Leitor
{
    static OcrEngine motor;

    [MethodImpl(MethodImplOptions.NoInlining)]
    public static Dictionary<string, object> Ler(byte[] imagem)
    {
        if (motor == null) motor = OcrEngine.TryCreateFromUserProfileLanguages();
        if (motor == null) throw new Exception("este Windows não tem leitor de texto");
        using (var onde = new InMemoryRandomAccessStream())
        using (var escrita = new DataWriter(onde))
        {
            escrita.WriteBytes(imagem);
            var guardar = escrita.StoreAsync(); while ((int)guardar.Status == 0) Thread.Sleep(1); guardar.GetResults();
            onde.Seek(0);
            var abrir = BitmapDecoder.CreateAsync(onde); while ((int)abrir.Status == 0) Thread.Sleep(1);
            var foto = abrir.GetResults();
            var decodificar = foto.GetSoftwareBitmapAsync(); while ((int)decodificar.Status == 0) Thread.Sleep(1);
            using (var bmp = decodificar.GetResults())
            {
                var ler = motor.RecognizeAsync(bmp); while ((int)ler.Status == 0) Thread.Sleep(2);
                var linhas = new List<object>();
                foreach (var l in ler.GetResults().Lines)
                {
                    var palavras = new List<object>();
                    foreach (var p in l.Words) { var q = p.BoundingRect; palavras.Add(new object[] { p.Text, (int)q.X, (int)q.Y, (int)Math.Ceiling(q.Width), (int)Math.Ceiling(q.Height) }); }
                    linhas.Add(palavras);
                }
                return new Dictionary<string, object> { { "w", (int)foto.PixelWidth }, { "h", (int)foto.PixelHeight }, { "linhas", linhas } };
            }
        }
    }
}
