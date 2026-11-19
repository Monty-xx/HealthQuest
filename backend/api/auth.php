<?php
session_start();
header("Content-Type: application/json");
require_once("../config/db.php");

$username = $_POST['username'];
$password = $_POST['password'];

$stmt = $conn->prepare("SELECT * FROM profiles WHERE username=? AND password=?");
$stmt->bind_param("ss", $username, $password);
$stmt->execute();
$result = $stmt->get_result();

if ($user = $result->fetch_assoc()) {
    $_SESSION['user'] = $user;
    echo json_encode(["session" => true, "profile" => $user]);
} else {
    echo json_encode(["session" => false, "error" => "Invalid credentials"]);
}
