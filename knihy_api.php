<?php
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
header('Content-Type: application/json; charset=utf-8');

function respond(int $status, array $data): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function readJsonBody(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) {
        respond(400, ['error' => 'Neplatné JSON údaje.']);
    }

    return $data;
}

function readBookFields(array $data): array
{
    $nazov = $data['nazov'] ?? null;
    $autor = $data['autor'] ?? null;
    $rok = filter_var($data['rok'] ?? null, FILTER_VALIDATE_INT);
    $cena = $data['cena'] ?? null;

    if (!is_string($nazov) || !is_string($autor) || $rok === false || !is_numeric($cena) || !is_finite((float) $cena) || $cena < 0) {
        respond(400, ['error' => 'Skontrolujte názov, autora, rok a cenu knihy.']);
    }

    $nazov = trim($nazov);
    $autor = trim($autor);
    if ($nazov === '' || $autor === '') {
        respond(400, ['error' => 'Názov a autor knihy nesmú byť prázdne.']);
    }

    return [
        'nazov' => $nazov,
        'autor' => $autor,
        'rok' => $rok,
        'cena' => (float) $cena,
    ];
}

function readBookId(): int
{
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        respond(400, ['error' => 'Neplatné ID knihy.']);
    }

    return $id;
}

function bookExists(mysqli $conn, int $id): bool
{
    $statement = $conn->prepare('SELECT id FROM knihy WHERE id = ?');
    $statement->bind_param('i', $id);
    $statement->execute();

    return $statement->get_result()->num_rows > 0;
}

try {
    require __DIR__ . '/db.php';
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        $result = $conn->query('SELECT id, nazov, autor, rok, cena, vymazana FROM knihy ORDER BY id');
        $books = $result->fetch_all(MYSQLI_ASSOC);
        foreach ($books as &$book) {
            $book['id'] = (int) $book['id'];
            $book['rok'] = (int) $book['rok'];
            $book['cena'] = (float) $book['cena'];
            $book['vymazana'] = (bool) $book['vymazana'];
        }
        unset($book);
        respond(200, $books);
    }

    if ($method === 'POST') {
        $book = readBookFields(readJsonBody());
        $statement = $conn->prepare('INSERT INTO knihy (nazov, autor, rok, cena) VALUES (?, ?, ?, ?)');
        $statement->bind_param('ssid', $book['nazov'], $book['autor'], $book['rok'], $book['cena']);
        $statement->execute();
        respond(201, ['message' => 'Kniha bola pridaná.', 'id' => $conn->insert_id]);
    }

    if (!in_array($method, ['PUT', 'PATCH', 'DELETE'], true)) {
        header('Allow: GET, POST, PUT, PATCH, DELETE');
        respond(405, ['error' => 'Nepodporovaná HTTP metóda.']);
    }

    $id = readBookId();
    if (!bookExists($conn, $id)) {
        respond(404, ['error' => 'Kniha sa nenašla.']);
    }

    if ($method === 'PUT') {
        $book = readBookFields(readJsonBody());
        $statement = $conn->prepare('UPDATE knihy SET nazov = ?, autor = ?, rok = ?, cena = ? WHERE id = ?');
        $statement->bind_param('ssidi', $book['nazov'], $book['autor'], $book['rok'], $book['cena'], $id);
        $statement->execute();
        respond(200, ['message' => 'Kniha bola upravená.']);
    }

    if ($method === 'PATCH') {
        $action = $_GET['action'] ?? '';
        if ($action === 'restore') {
            $statement = $conn->prepare('UPDATE knihy SET vymazana = 0 WHERE id = ?');
            $statement->bind_param('i', $id);
            $statement->execute();
            respond(200, ['message' => 'Kniha bola obnovená.']);
        }

        if ($action === 'price') {
            $data = readJsonBody();
            $cena = $data['cena'] ?? null;
            if (!is_numeric($cena) || !is_finite((float) $cena) || $cena < 0) {
                respond(400, ['error' => 'Zadajte platnú cenu.']);
            }

            $cena = (float) $cena;
            $statement = $conn->prepare('UPDATE knihy SET cena = ? WHERE id = ?');
            $statement->bind_param('di', $cena, $id);
            $statement->execute();
            respond(200, ['message' => 'Cena bola upravená.']);
        }

        respond(400, ['error' => 'Neznáma operácia.']);
    }

    if ($method === 'DELETE') {
        $statement = $conn->prepare('UPDATE knihy SET vymazana = 1 WHERE id = ?');
        $statement->bind_param('i', $id);
        $statement->execute();
        respond(200, ['message' => 'Kniha bola odstránená zo zoznamu.']);
    }
} catch (mysqli_sql_exception $error) {
    error_log('Chyba API knižnice: ' . $error->getMessage());
    respond(500, ['error' => 'Databáza knižnice je dočasne nedostupná.']);
}
