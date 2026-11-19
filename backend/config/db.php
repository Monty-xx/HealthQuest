<?php
$conn = new mysqli("localhost", "root", "password", "healthquest");
if ($conn->connect_error) {
    die(json_encode(["error" => "Connection failed"]));
}
?>
