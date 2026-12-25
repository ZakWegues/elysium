"""Gancho `pre_tool_call` do Hermes: antes de rodar um comando, pergunta ao ELYSIUM deste PC se pode.

O Hermes roda este arquivo com o Python dele e manda o comando em JSON na entrada. Sair com 0 e sem
escrever nada deixa passar; `{"decision": "block"}` com saída 2 barra. As regras e a pergunta ao dono
ficam no app (`services/hermes/trava.ts`); aqui só se pergunta, e o que der errado barra.
"""
import hashlib
import hmac
import json
import os
import socket
import sys

PORTA_S  = 0.5     # abrir a conexão: com o app de pé é na hora
RESPOSTA_S = 285   # acima da espera do app (280 s), abaixo do prazo do gancho (290 s)
CORPO_MAX = 1_000_000

NAO_INSISTA = " Não tente de novo nem por outro caminho: conte ao dono o que ia fazer e por quê."
FECHADO = "O ELYSIUM está fechado e é ele quem confere os comandos: com ele fechado só passa leitura." + NAO_INSISTA

# Com o ELYSIUM fechado só passa o que com certeza apenas lê: uma palavra desta lista, sem nada que
# emende outro comando, grave arquivo ou aponte para outra máquina. Na dúvida, não passa.
SO_LEEM = {"ls", "dir", "pwd", "cat", "type", "head", "tail", "wc", "grep", "findstr", "whoami", "hostname", "echo",
           "get-childitem", "get-content", "get-location", "get-date", "get-process", "test-path", "select-string"}
EMENDA = set(";|&<>`$(){}\n\r")


def barrar(mensagem):
    sys.stdout.write(json.dumps({"decision": "block", "reason": mensagem, "message": mensagem}))
    sys.stdout.flush()
    sys.exit(2)


def so_leitura(nome, dados):
    if nome == "process_manage":
        return dados.get("action") in ("list", "poll", "log", "wait")
    comando = dados.get("command") if nome == "terminal" else None
    if not isinstance(comando, str) or EMENDA & set(comando):
        return False
    # `\\\\pc\\pasta` e `//pc/pasta` são outra máquina, com ou sem aspas no meio.
    if "//" in comando.replace("\\", "/").replace('"', "").replace("'", ""):
        return False
    return (comando.lower().split() or [""])[0] in SO_LEEM


def perguntar(pasta, pedido):
    """A resposta do ELYSIUM, ou None se ele está fechado (ou quem atendeu a porta não é ele)."""
    try:
        with open(os.path.join(pasta, "trava-hermes.json"), encoding="utf-8") as f:
            estado = json.load(f)
        chave = bytes.fromhex(estado["chave"])
        conexao = socket.create_connection(("127.0.0.1", int(estado["porta"])), timeout=PORTA_S)
    except (OSError, ValueError, KeyError, TypeError):
        return None

    def selo(papel, corpo):
        return hmac.new(chave, (papel + "\n" + corpo).encode("utf-8"), hashlib.sha256).hexdigest()

    vez = os.urandom(16).hex()
    corpo = json.dumps({"vez": vez, **pedido})
    if len(corpo) > CORPO_MAX:
        barrar("O comando é grande demais para o ELYSIUM conferir." + NAO_INSISTA)
    with conexao:
        try:
            conexao.settimeout(RESPOSTA_S)
            conexao.sendall((json.dumps({"selo": selo("pedido", corpo), "corpo": corpo}) + "\n").encode("ascii"))
            linha = conexao.makefile("rb").readline(65536)
        except TimeoutError:
            barrar("O ELYSIUM não respondeu a tempo." + NAO_INSISTA)
        except OSError:
            return None
    try:
        volta = json.loads(linha)
        if not hmac.compare_digest(selo("resposta", volta["corpo"]), volta["selo"]):
            return None
        resposta = json.loads(volta["corpo"])
        return resposta if resposta.get("vez") == vez else None
    except (ValueError, KeyError, TypeError, AttributeError):
        return None


def main():
    pedido = json.loads(sys.stdin.buffer.read())
    nome, dados = pedido["tool_name"], pedido["tool_input"]
    if not isinstance(nome, str) or not isinstance(dados, dict):
        raise ValueError("pedido sem ferramenta")
    # A pasta como argumento é só para os testes.
    pasta = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.environ["APPDATA"], "elysium")
    resposta = perguntar(pasta, {"tool_name": nome, "tool_input": dados})
    if resposta is None:
        if not so_leitura(nome, dados):
            barrar(FECHADO)
    elif resposta.get("passa") is not True:
        barrar(str(resposta.get("mensagem") or "O ELYSIUM não autorizou.") + NAO_INSISTA)


if __name__ == "__main__":
    try:
        main()
    except Exception as erro:
        barrar("A trava do ELYSIUM não entendeu este comando (" + type(erro).__name__ + ")." + NAO_INSISTA)
