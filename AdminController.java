package backend2.demo.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import backend2.demo.entity.DataEntity;
import backend2.demo.entity.LogEntity;
import backend2.demo.entity.User;
import backend2.demo.repository.DataRepository;
import backend2.demo.repository.LogRepository;
import backend2.demo.repository.UserRepository;
import backend2.demo.service.EmailService;
import backend2.demo.service.ExcelService;
import backend2.demo.service.UserService;

@RestController
@RequestMapping("/admin")
@CrossOrigin(origins = "*", allowedHeaders = "*", methods = {
        RequestMethod.GET, RequestMethod.POST,
        RequestMethod.PUT, RequestMethod.DELETE,
        RequestMethod.OPTIONS
})

public class AdminController {

    @Autowired
    private UserRepository userRepo;
    @Autowired
    private DataRepository dataRepo;
    @Autowired
    private PasswordEncoder encoder;
    @Autowired
    private ExcelService excelService;
    @Autowired
    private UserService userService;
    @Autowired
    private LogRepository logRepository;
    @Autowired
    private EmailService emailService;

    @PostMapping("/create-user")
    public ResponseEntity<?> create(@RequestBody User user) {

        if (user.getEmail() == null || user.getEmail().isEmpty())
            return ResponseEntity.badRequest().body("Email obligatoire");
        // format email::
        if (!user.getEmail().matches("^[A-Za-z0-9._%+-]+@gmail\\.com$"))
            return ResponseEntity.badRequest(
        ).body("Email invalide — format: username@gmail.com");
        // chercher par email dans le backend
        if (userRepo.findByEmail(user.getEmail()).isPresent())
            return ResponseEntity.status(409).body("EMAIL_EXISTS: " + user.getEmail());

        user.setPassword(encoder.encode(user.getPassword()));
        return ResponseEntity.ok(userRepo.save(user));
        /*
         * if (userRepo.findByUsername(user.getUsername()).isPresent())
         * return ResponseEntity.status(409).body("USERNAME_EXISTS: " +
         * user.getUsername());
         * user.setPassword(encoder.encode(user.getPassword()));
         * return ResponseEntity.ok(userRepo.save(user));
         */
    }

    @PostMapping("/change-my-password")
    public ResponseEntity<String> changeMyPassword(
            @RequestBody Map<String, String> body,
            @RequestHeader("Authorization") String token) {

        String decoded = new String(java.util.Base64.getDecoder().decode(
                token.replace("Bearer ", "").trim()));
        int lastColon = decoded.lastIndexOf(":");
        String identifier = decoded.substring(0, lastColon);
        String role = decoded.substring(lastColon + 1);

        String oldPassword = body.get("oldPassword");
        String newPassword = body.get("newPassword");

        User user;
        if (role.equals("ADMIN")) {
            //
            user = userRepo.findByRole("ADMIN")
                    .orElseThrow(() -> new RuntimeException("Admin not found"));
        } else {

            user = userRepo.findByEmail(identifier)
                    .orElseThrow(() -> new RuntimeException("User not found"));
        }

        if (!encoder.matches(oldPassword, user.getPassword()))
            return ResponseEntity.status(403).body("Ancien mot de passe incorrect");
        user.setPassword(encoder.encode(newPassword));
        userRepo.save(user);
        return ResponseEntity.ok("Mot de passe changé ");
    }

    // new one
    @PostMapping("/send-password-email")
    public ResponseEntity<String> sendPasswordEmail(
            @RequestBody Map<String, String> body,
            @RequestHeader("Authorization") String token) {
        String targetUsername = body.get("username");
        String newPassword = body.get("newPassword");
        String emailInput = body.get("email");

        User user;

        if (emailInput == null || emailInput.isEmpty()) {
            return ResponseEntity.badRequest().body("Email required");
        }
        if (!emailInput.toLowerCase().endsWith("@gmail.com")) {
            return ResponseEntity.badRequest().body("Email doit être @gmail.com");
        }

        if (emailInput != null && !emailInput.isEmpty()) {
            // Cherche par email si fourni — identifie le bon user
            user = userRepo.findByEmail(emailInput).orElse(null);
            if (user == null)
                return ResponseEntity.status(404).body("Aucun compte trouvé pour " + emailInput);
            // Vérifie que le username correspond
            if (!user.getUsername().equals(targetUsername))
                return ResponseEntity.status(400).body("Username et email ne correspondent pas");
        } else {
            // Fallback — cherche par username seul
            user = userRepo.findByUsername(targetUsername).orElse(null);
            if (user == null)
                return ResponseEntity.status(404).body("User introuvable: " + targetUsername);
            if (user.getEmail() == null || user.getEmail().isEmpty())
                return ResponseEntity.status(400).body("Cet utilisateur n'a pas d'email — spécifiez-le manuellement");
            emailInput = user.getEmail();
        }

        user.setPassword(encoder.encode(newPassword));
        userRepo.save(user);
        emailService.sendCode(emailInput, newPassword);

        LogEntity log = new LogEntity();
        log.setUsername(extractUsername(token));
        log.setAction("RESET_PWD");
        log.setHostname("—");
        log.setDetail("Password envoyé à " + emailInput);
        log.setDate(java.time.LocalDateTime.now());
        logRepository.save(log);

        return ResponseEntity.ok("Email envoyé à " + emailInput);
    }

    @GetMapping("/search")
    public List<DataEntity> search(@RequestParam String key) {
        return dataRepo.findByHostnameContaining(key);
    }

    @PostMapping("/import")
    public ResponseEntity<?> importFile(
            @RequestParam("file") MultipartFile file,
            @RequestHeader("Authorization") String token) throws Exception {
        ExcelService.ImportResult result = excelService.importExcel(file, extractUsername(token));
        Map<String, Object> response = new HashMap<>();
        response.put("inserted", result.inserted);
        response.put("duplicates", result.duplicates);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/update")
    public ResponseEntity<String> update(
            @RequestParam String hostname,
            @RequestBody DataEntity dto,
            @RequestHeader("Authorization") String token) {
        userService.update(hostname, dto, extractUsername(token));
        return ResponseEntity.ok("Updated");
    }

    @PostMapping("/insert")
    public ResponseEntity<String> insert(
            @RequestBody DataEntity dto,
            @RequestHeader("Authorization") String token) {
        if (dataRepo.findByHostname(dto.getHostname()).isPresent())
            return ResponseEntity.status(409).body("HOSTNAME_EXISTS: " + dto.getHostname());
        userService.insert(dto, extractUsername(token));
        return ResponseEntity.ok("Inserted");
    }

    @DeleteMapping("/delete")
    public ResponseEntity<String> delete(
            @RequestParam String hostname,
            @RequestHeader("Authorization") String token) {
        userService.delete(hostname, extractUsername(token));
        return ResponseEntity.ok("Deleted");
    }

    @GetMapping("/logs")
    public List<LogEntity> getLogs() {
        return logRepository.findAll();
    }

    // username:ROLE → lastIndexOf(":") pour gérer usernames avec ":"
    public String extractUsername(String bearerToken) {
        try {
            String token = bearerToken.replace("Bearer ", "").trim();
            String decoded = new String(java.util.Base64.getDecoder().decode(token));
            int lastColon = decoded.lastIndexOf(":");
            return lastColon > 0 ? decoded.substring(0, lastColon) : decoded;
        } catch (Exception e) {
            return "unknown";
        }
    }

}
